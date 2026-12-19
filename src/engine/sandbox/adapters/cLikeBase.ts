import {
  countBracesOutsideStrings,
  replaceMathBuiltins,
  splitTopLevelCommaList,
  stripCBlockCommentsLineAligned,
  stripLineComment,
  validateDelimitersAndQuotes,
} from '../utils/lexerUtils';

export { validateDelimitersAndQuotes };

export const C_LIKE_TYPE =
  '(?:size_t|ssize_t|int64_t|uint64_t|int32_t|uint32_t|unsigned\\s+long(?:\\s+long)?|unsigned\\s+int|unsigned|long(?:\\s+long)?|int|short|char|byte|double|float|bool|boolean|void|string|String|auto|vector<[^>]+>|List<[^>]+>|ArrayList<[^>]+>|unordered_map<[^>]+>|Map<[^>]+>|HashMap<[^>]+>|int\\[\\]|String\\[\\])';

const FN_DECL_RE = new RegExp(
  `^(\\s*)(?:(?:public|private|protected|static|inline|const|final)\\s+)*${C_LIKE_TYPE}\\s+([A-Za-z_]\\w*)\\s*\\(([^)]*)\\)\\s*\\{`
);

const VAR_DECL_RE = new RegExp(
  `^(\\s*)(?:(?:const|final)\\s+)?${C_LIKE_TYPE}\\s+([A-Za-z_]\\w*)\\s*=`
);

const UNINIT_VAR_RE = new RegExp(
  `^(\\s*)(?:(?:const|final)\\s+)?${C_LIKE_TYPE}\\s+([A-Za-z_]\\w*)\\s*;\\s*$`
);

const FOR_TYPE_RE = new RegExp(
  `\\bfor\\s*\\(\\s*(?:(?:const|final)\\s+)?${C_LIKE_TYPE}\\s+`,
  'g'
);

const RANGE_FOR_RE = new RegExp(
  `^(\\s*)for\\s*\\(\\s*(?:(?:const|final)\\s+)?${C_LIKE_TYPE}(?:\\s*[&*])?\\s+([A-Za-z_]\\w*)\\s*:\\s*([^)]+)\\)\\s*\\{`
);

export interface CLikeOptions {
  stripStdPrefix?: boolean;
  unwrapOuterClass?: boolean;
  extraTransform?: (line: string) => string;
}

export function transpileCLikeSource(source: string, opts: CLikeOptions): string {
  const lines = stripCBlockCommentsLineAligned(source).split(/\r?\n/);
  let classBraceDepth: number | null = null;
  let braceDepth = 0;

  return lines
    .map((rawLine) => {
      const stripped = stripLineComment(rawLine, '//');
      const trimmed = stripped.trim();
      if (!trimmed) return '';

      // Neutralize preprocessor directives, namespaces, imports, packages
      if (
        trimmed.startsWith('#') ||
        /^using\s+namespace\s+\w+\s*;/.test(trimmed) ||
        /^import\s+[\w.*]+\s*;/.test(trimmed) ||
        /^package\s+[\w.]+\s*;/.test(trimmed)
      ) {
        return `// ${trimmed}`;
      }

      // Unwrap outer class shell (Java `public class Main {` / `class Solution {`)
      if (
        opts.unwrapOuterClass &&
        classBraceDepth === null &&
        /^(?:public\s+)?class\s+[A-Za-z_]\w*\s*\{/.test(trimmed)
      ) {
        braceDepth += 1;
        classBraceDepth = braceDepth;
        return `// ${trimmed}`;
      }

      let line = opts.stripStdPrefix ? stripped.replace(/\bstd::/g, '') : stripped;

      const delta = countBracesOutsideStrings(line);
      if (opts.unwrapOuterClass && classBraceDepth !== null && trimmed === '}' && braceDepth === classBraceDepth) {
        braceDepth -= 1;
        classBraceDepth = null;
        return '// }';
      }
      braceDepth += delta;

      // Normalize `main(...)` entry point
      if (/^(?:public\s+static\s+void|int|void)\s+main\s*\([^)]*\)\s*\{/.test(trimmed)) {
        return line.replace(
          /^(\s*)(?:public\s+static\s+void|int|void)\s+main\s*\([^)]*\)\s*\{/,
          '$1function main() {'
        );
      }

      // Function declarations
      line = line.replace(FN_DECL_RE, (_m, indent, fnName, paramsRaw: string) => {
        const params = splitTopLevelCommaList(paramsRaw)
          .map((p) => {
            const tokens = p.replace(/[&*]/g, '').trim().split(/\s+/);
            return tokens[tokens.length - 1] || '';
          })
          .filter(Boolean)
          .join(', ');
        return `${indent}function ${fnName}(${params}) {`;
      });

      // Integer `/ 2` heuristic
      line = line.replace(/\b([A-Za-z_]\w*)\s*\/\s*2\b/g, 'Math.floor($1 / 2)');

      // Range-based `for (auto x : arr)` / Java `for (int x : arr)` -> tracked via `__ptr_x`
      line = line.replace(
        RANGE_FOR_RE,
        '$1for (let [__ptr_$2, $2] of Array.from($3).map((__v, __k) => [__k, __v])) {'
      );

      // Language-specific transforms
      if (opts.extraTransform) {
        line = opts.extraTransform(line);
      }

      // Shared STL / Java collection & string method normalization
      line = line
        .replace(/\.size\(\)/g, '.length')
        .replace(/\.length\(\)/g, '.length')
        .replace(/\.empty\(\)/g, '.length === 0')
        .replace(/\.isEmpty\(\)/g, '.length === 0')
        .replace(/\.push_back\(/g, '.push(')
        .replace(/\.pop_back\(\)/g, '.pop()')
        .replace(/\.add\(/g, '.push(')
        .replace(/([A-Za-z_]\w*)\.count\(([^)]+)\)/g, '(($2) in $1)')
        .replace(/([A-Za-z_]\w*)\.containsKey\(([^)]+)\)/g, '(($2) in $1)')
        .replace(/([A-Za-z_]\w*)\.put\(([^,]+),\s*([^)]+)\)/g, '$1[$2] = $3')
        .replace(/([A-Za-z_]\w*)\.get\(([^)]+)\)/g, '$1[$2]');

      // Variable & standard C-style `for` declarations
      line = line
        .replace(VAR_DECL_RE, '$1let $2 =')
        .replace(UNINIT_VAR_RE, '$1let $2;')
        .replace(FOR_TYPE_RE, 'for (let ');

      return replaceMathBuiltins(line);
    })
    .join('\n');
}
