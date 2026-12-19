import { sanitizeStrictIdentifiers } from '../jsSyntax';
import {
  countDelimitersOutsideStrings,
  replaceMathBuiltins,
  splitTopLevelCommaList,
  stripCBlockCommentsLineAligned,
  stripLineComment,
  validateDelimitersAndQuotes,
} from '../utils/lexerUtils';

export { validateDelimitersAndQuotes };

/**
 * Balanced angle-bracket pattern supporting up to 3 levels of nested generics
 * (e.g. `vector<vector<string> >`, `unordered_map<string, vector<pair<int, int>>>`).
 */
export const NESTED_ANGLES = '<(?:[^<>]|<(?:[^<>]|<[^<>]*>)*>)*>';

const PRIMITIVE_TYPES =
  'size_t|ssize_t|int64_t|uint64_t|int32_t|uint32_t|unsigned\\s+long(?:\\s+long)?|unsigned\\s+int|unsigned|long(?:\\s+long)?|int|short|char|byte|double|float|bool|boolean|void|string|String|StringBuilder|auto|TreeNode|ListNode';

const GENERIC_TYPES = `(?:vector|List|ArrayList|unordered_map|unordered_set|map|set|stack|queue|deque|priority_queue|pair|Map|HashMap|Set|HashSet)\\s*${NESTED_ANGLES}`;

export const C_LIKE_TYPE = `(?:${PRIMITIVE_TYPES}|${GENERIC_TYPES})(?:\\s*(?:\\[\\]|[*&]))*`;

const PASS_BY_VAL_CONTAINER_RE =
  /^(?:const\s+)?(?:vector|unordered_map|unordered_set|map|set|stack|queue|deque|List|ArrayList|Map|HashMap|Set|HashSet)\s*</;

const FLOAT_TYPE_RE = /^\s*(?:const\s+|static\s+)?(?:double|float)(?:\s*[&*])?\s*$/;
const STRING_TYPE_RE = /^\s*(?:const\s+|static\s+)?(?:string|String)(?:\s*[&*])?\s*$/;

const CLIKE_STRICT_WORDS = new Set(['package', 'interface', 'implements', 'yield']);

function buildTypePattern(extraClassNames: Set<string>): string {
  if (extraClassNames.size === 0) return C_LIKE_TYPE;
  const escaped = Array.from(extraClassNames)
    .map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  return `(?:${PRIMITIVE_TYPES}|${GENERIC_TYPES}|${escaped})(?:\\s*(?:\\[\\]|[*&]))*`;
}

/**
 * Transforms string-outside code fragments safely using a string/char scanner
 * so literals like `"a / b"` or `"100L"` are never corrupted.
 */
export function mapOutsideStrings(
  line: string,
  fn: (segment: string) => string
): string {
  let out = '';
  let buf = '';
  let i = 0;

  while (i < line.length) {
    const ch = line[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      if (buf) {
        out += fn(buf);
        buf = '';
      }
      const q = ch;
      let lit = q;
      i++;
      while (i < line.length) {
        const c = line[i];
        lit += c;
        if (c === '\\' && i + 1 < line.length) {
          lit += line[i + 1];
          i += 2;
          continue;
        }
        i++;
        if (c === q) break;
      }
      out += lit;
      continue;
    }
    buf += ch;
    i++;
  }
  if (buf) out += fn(buf);
  return out;
}

/**
 * Rewrites C++/Java char arithmetic (`s[i] - 'a'`, `'a' + offset`, `s.charAt(i) - '0'`)
 * without altering char equality comparisons (`s[i] == 'a'`).
 */
export function rewriteCharArithmetic(line: string): string {
  let out = line;
  // `<lhs> - 'a'`
  out = out.replace(
    /([A-Za-z_]\w*(?:\[[^\]]+\]|\.[A-Za-z_]\w*\([^)]*\))?|\([^)]+\)|'(?:\\.|[^'])')\s*([+-])\s*'(?:(\\.)|([^']))'/g,
    (_m, lhs, op, esc: string, ch: string) => {
      const lit = esc ? `'${esc}'` : `'${ch}'`;
      return op === '-'
        ? `(__cl.code(${lhs}) - ${lit}.charCodeAt(0))`
        : `(__cl.code(${lhs}) + ${lit}.charCodeAt(0))`;
    }
  );
  // `'z' - <rhs>`
  out = out.replace(
    /'(?:(\\.)|([^']))'\s*([+-])\s*([A-Za-z_]\w*(?:\[[^\]]+\]|\.[A-Za-z_]\w*\([^)]*\))?|\([^)]+\))/g,
    (_m, esc: string, ch: string, op, rhs) => {
      const lit = esc ? `'${esc}'` : `'${ch}'`;
      return op === '-'
        ? `(${lit}.charCodeAt(0) - __cl.code(${rhs}))`
        : `(${lit}.charCodeAt(0) + __cl.code(${rhs}))`;
    }
  );
  return out;
}

/**
 * Finds integer `/` division operators outside strings and rewrites them to `__cl.div(a, b)`
 * when neither direct operand is a float literal (`2.0`) or declared float/double variable.
 */
export function rewriteIntegerDivision(
  line: string,
  floatVars: Set<string>
): string {
  let current = line;
  let searchFrom = 0;

  while (searchFrom < current.length) {
    let slashIdx = -1;
    let inStr: string | null = null;
    for (let i = searchFrom; i < current.length; i++) {
      const ch = current[i];
      if (inStr) {
        if (ch === '\\') {
          i++;
          continue;
        }
        if (ch === inStr) inStr = null;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        inStr = ch;
        continue;
      }
      if (ch === '/' && current[i + 1] === '/') {
        return current;
      }
      if (
        ch === '/' &&
        current[i + 1] !== '/' &&
        current[i + 1] !== '*' &&
        current[i + 1] !== '=' &&
        current[i - 1] !== '*' &&
        current[i - 1] !== '/'
      ) {
        slashIdx = i;
        break;
      }
    }

    if (slashIdx === -1) break;

    // Scan left multiplicative operand
    let lEnd = slashIdx - 1;
    while (lEnd >= 0 && /\s/.test(current[lEnd])) lEnd--;
    let lStart = lEnd;
    if (lEnd >= 0) {
      let p = 0;
      let b = 0;
      while (lStart >= 0) {
        const c = current[lStart];
        if (c === ')') p++;
        else if (c === '(') {
          if (p === 0) break;
          p--;
        } else if (c === ']') b++;
        else if (c === '[') {
          if (b === 0) break;
          b--;
        } else if (p === 0 && b === 0 && !/[A-Za-z0-9_.]/.test(c)) {
          break;
        }
        lStart--;
      }
      lStart++;
    }

    // Scan right multiplicative operand
    let rStart = slashIdx + 1;
    while (rStart < current.length && /\s/.test(current[rStart])) rStart++;
    let rEnd = rStart;
    if (rStart < current.length) {
      if (current[rStart] === '-' || current[rStart] === '+') rEnd++;
      let p = 0;
      let b = 0;
      while (rEnd < current.length) {
        const c = current[rEnd];
        if (c === '(') p++;
        else if (c === ')') {
          if (p === 0) break;
          p--;
        } else if (c === '[') b++;
        else if (c === ']') {
          if (b === 0) break;
          b--;
        } else if (p === 0 && b === 0 && !/[A-Za-z0-9_.]/.test(c)) {
          break;
        }
        rEnd++;
      }
    }

    const lhs = current.slice(lStart, lEnd + 1).trim();
    const rhs = current.slice(rStart, rEnd).trim();
    if (!lhs || !rhs) {
      searchFrom = slashIdx + 1;
      continue;
    }

    const lhsIsFloat =
      /\d+\.\d/.test(lhs) ||
      floatVars.has(lhs) ||
      lhs.startsWith('Math.') ||
      lhs.includes('(double)') ||
      lhs.includes('(float)');
    const rhsIsFloat =
      /\d+\.\d/.test(rhs) ||
      floatVars.has(rhs) ||
      rhs.startsWith('Math.') ||
      rhs.includes('(double)') ||
      rhs.includes('(float)');

    if (lhsIsFloat || rhsIsFloat) {
      searchFrom = slashIdx + 1;
      continue;
    }

    const replacement = `__cl.div(${lhs}, ${rhs})`;
    current =
      current.slice(0, lStart) + replacement + current.slice(rEnd);
    searchFrom = lStart + replacement.length;
  }

  return current;
}

/**
 * Folds multi-line parenthesized signatures/headers and Allman `{` opening braces
 * onto the first line while leaving empty placeholders so line numbers stay 1:1.
 */
function foldMultilineHeaders(lines: string[]): string[] {
  const out = [...lines];
  let i = 0;

  while (i < out.length) {
    const first = stripLineComment(out[i], '//');
    const trimmed = first.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      i++;
      continue;
    }

    let paren = countDelimitersOutsideStrings(first).paren;
    let combined = first;
    let j = i;

    while (paren > 0 && j + 1 < out.length) {
      j++;
      const nextRaw = stripLineComment(out[j], '//');
      const nextTrim = nextRaw.trim();
      combined += nextTrim ? ' ' + nextTrim : '';
      paren += countDelimitersOutsideStrings(nextRaw).paren;
      out[j] = '';
    }

    const combTrim = combined.trim();
    if (
      j + 1 < out.length &&
      !combTrim.endsWith(';') &&
      !combTrim.endsWith('{') &&
      (combTrim.endsWith(')') ||
        /^(?:public\s+|private\s+|final\s+)?(?:class|struct)\s+[A-Za-z_]\w*/.test(combTrim) ||
        /^do$/.test(combTrim) ||
        /^else$/.test(combTrim))
    ) {
      const nextTrim = stripLineComment(out[j + 1], '//').trim();
      if (nextTrim === '{') {
        combined = `${combined.trimEnd()} {`;
        out[j + 1] = '';
        j++;
      }
    }

    if (j > i) {
      out[i] = combined;
      i = j + 1;
    } else {
      i++;
    }
  }

  return out;
}

export interface CLikeOptions {
  stripStdPrefix?: boolean;
  unwrapOuterClass?: boolean;
  cloneValueParams?: boolean;
  extraTransform?: (
    line: string,
    ctx: { stringVars: Set<string>; floatVars: Set<string>; customClasses: Set<string> }
  ) => string;
}

export function transpileCLikeSource(source: string, opts: CLikeOptions): string {
  const rawLines = stripCBlockCommentsLineAligned(source).split(/\r?\n/);
  const lines = foldMultilineHeaders(rawLines);

  interface ClassFrame {
    name: string;
    depth: number;
    unwrap: boolean;
  }
  const classStack: ClassFrame[] = [];
  const customClasses = new Set<string>();
  const floatVars = new Set<string>();
  const stringVars = new Set<string>();
  const forwardDefaults = new Map<string, string[]>();
  let braceDepth = 0;

  return lines
    .map((rawLine) => {
      const stripped = stripLineComment(rawLine, '//');
      const trimmed = stripped.trim();
      if (!trimmed) return '';

      // `#define NAME VALUE` (object-like macro constants)
      const defineConstMatch = trimmed.match(/^#define\s+([A-Za-z_]\w*)\s+(.+)$/);
      if (defineConstMatch && !defineConstMatch[1].includes('(')) {
        const val = defineConstMatch[2].trim();
        return `const ${defineConstMatch[1]} = ${val};`;
      }

      // Neutralize other preprocessor directives, namespaces, imports, packages, typedefs
      if (
        trimmed.startsWith('#') ||
        /^using\s+namespace\s+\w+\s*;/.test(trimmed) ||
        /^using\s+[A-Za-z_]\w*\s*=.*;/.test(trimmed) ||
        /^typedef\s+.*;/.test(trimmed) ||
        /^import\s+[\w.*]+\s*;/.test(trimmed) ||
        /^package\s+[\w.]+\s*;/.test(trimmed)
      ) {
        return `// ${trimmed}`;
      }

      // Detect `class Name {` or `struct Name {`
      const classStartMatch = trimmed.match(
        /^(\s*)(?:(?:public|private|final)\s+)*(class|struct)\s+([A-Za-z_]\w*)(?:\s*:\s*[^{]+)?\s*\{/
      );
      if (classStartMatch) {
        const [, indent, , className] = classStartMatch;
        braceDepth += 1;
        const shouldUnwrap =
          Boolean(opts.unwrapOuterClass) &&
          (className === 'Solution' || className === 'Main');
        classStack.push({ name: className, depth: braceDepth, unwrap: shouldUnwrap });
        if (shouldUnwrap) {
          return `// ${trimmed}`;
        }
        customClasses.add(className);
        return `${indent}class ${className} {`;
      }

      let line = opts.stripStdPrefix ? stripped.replace(/\bstd::/g, '') : stripped;

      const activeClass = classStack[classStack.length - 1];
      const delta = countDelimitersOutsideStrings(line).brace;

      // Closing brace of an active class/struct
      if (
        activeClass &&
        /^\};?$/.test(trimmed) &&
        braceDepth === activeClass.depth
      ) {
        braceDepth -= 1;
        classStack.pop();
        return activeClass.unwrap ? '// }' : '}';
      }

      const depthBeforeLine = braceDepth;
      braceDepth += delta;

      // Strip C++ access labels (`public:`, `private:`, `protected:`) inside any class/struct
      if (activeClass && depthBeforeLine === activeClass.depth) {
        if (/^(?:public|private|protected)\s*:\s*$/.test(trimmed)) {
          return `// ${trimmed}`;
        }
        line = line.replace(/^(\s*)(?:public|private|protected)\s*:\s*/, '$1');
      }

      // Common pointer, cast & null normalization outside strings
      line = mapOutsideStrings(line, (seg) =>
        seg
          .replace(/->/g, '.')
          .replace(/\bnullptr\b/g, 'null')
          .replace(/\bNULL\b/g, 'null')
          .replace(/\b(\d+)(?:ULL|LL|UL|L)\b/gi, '$1')
          .replace(
            /\(\s*(?:size_t|ssize_t|int64_t|uint64_t|int32_t|uint32_t|unsigned\s+long(?:\s+long)?|unsigned\s+int|long(?:\s+long)?|int|short|char|byte|double|float)\s*\)\s*/g,
            ''
          )
      );

      // Normalize `main(...)` entry point (do not return early if statements share the same line)
      if (/^(?:public\s+static\s+void|int|void)\s+main\s*\([^)]*\)\s*\{/.test(trimmed)) {
        line = line.replace(
          /^(\s*)(?:public\s+static\s+void|int|void)\s+main\s*\([^)]*\)\s*\{/,
          '$1function main() {'
        );
        if (/^(\s*)function main\(\) \{\s*$/.test(line)) {
          return line;
        }
      }

      const typePat = buildTypePattern(customClasses);

      // Forward function declarations (`int add(int a, int b = 10);`) -> record defaults & comment out
      const fwdMatch = !activeClass
        ? trimmed.match(
            new RegExp(
              `^(?:(?:public|private|protected|static|inline|virtual|const)\\s+)*${typePat}\\s+([A-Za-z_]\\w*)\\s*\\(([^)]*)\\)\\s*;\\s*$`
            )
          )
        : null;
      if (fwdMatch) {
        const [, fnName, fwdParams] = fwdMatch;
        const defs = splitTopLevelCommaList(fwdParams).map((p) => {
          const eqIdx = p.indexOf('=');
          return eqIdx !== -1 ? p.slice(eqIdx + 1).trim() : '';
        });
        if (defs.some(Boolean)) forwardDefaults.set(fnName, defs);
        return `// forward decl: ${trimmed}`;
      }

      // Constructors inside non-unwrapped classes/structs (`Node(int v): val(v), next(null) { ... }`)
      if (activeClass && !activeClass.unwrap && depthBeforeLine === activeClass.depth) {
        const ctorRe = new RegExp(
          `^(\\s*)(?:(?:public|private|protected)\\s+)?${activeClass.name}\\s*\\(([^)]*)\\)(?:\\s*:\\s*([^{]+))?\\s*\\{(.*)$`
        );
        const ctorMatch = line.match(ctorRe);
        if (ctorMatch) {
          const [, indent, paramsRaw, initListRaw, rest] = ctorMatch;
          const cleanParams = splitTopLevelCommaList(paramsRaw)
            .map((p) => {
              const eqIdx = p.indexOf('=');
              const lhsPart = eqIdx !== -1 ? p.slice(0, eqIdx) : p;
              const defPart = eqIdx !== -1 ? ` = ${p.slice(eqIdx + 1).trim()}` : '';
              const tokens = lhsPart.replace(/[&*]/g, '').trim().split(/\s+/);
              return (tokens[tokens.length - 1] || '') + defPart;
            })
            .filter(Boolean)
            .join(', ');
          const initStmts = initListRaw
            ? splitTopLevelCommaList(initListRaw)
                .map((item) => {
                  const im = item.trim().match(/^([A-Za-z_]\w*)\s*\((.*)\)$/);
                  return im ? `this.${im[1]} = ${im[2]};` : '';
                })
                .filter(Boolean)
                .join(' ')
            : '';
          return `${indent}constructor(${cleanParams}) {${initStmts ? ' ' + initStmts : ''}${rest}`;
        }
      }

      // Function or class method declarations
      const fnDeclRe = new RegExp(
        `^(\\s*)(?:(?:public|private|protected|static|inline|virtual|const|final)\\s+)*${typePat}\\s+([A-Za-z_]\\w*)\\s*\\(([^)]*)\\)\\s*(?:const\\s*)?(?:override\\s*)?\\{`
      );
      const isDirectCustomMethod =
        Boolean(activeClass && !activeClass.unwrap && depthBeforeLine === activeClass.depth);
      const isStaticClassMethod = /\bstatic\b/.test(line);

      line = line.replace(fnDeclRe, (_m, indent, fnName, paramsRaw: string) => {
        const valueContainers: string[] = [];
        const fwdDefs = forwardDefaults.get(fnName);
        const params = splitTopLevelCommaList(paramsRaw)
          .map((p, pIdx) => {
            const eqIdx = p.indexOf('=');
            const lhsPart = eqIdx !== -1 ? p.slice(0, eqIdx).trim() : p.trim();
            const inlineDef = eqIdx !== -1 ? p.slice(eqIdx + 1).trim() : '';
            const inheritedDef = !inlineDef && fwdDefs?.[pIdx] ? fwdDefs[pIdx] : inlineDef;
            const defPart = inheritedDef ? ` = ${inheritedDef}` : '';
            const hasRef = /&/.test(lhsPart);
            const cleaned = lhsPart.replace(/[&*]/g, '').trim();
            const tokens = cleaned.split(/\s+/);
            const paramName = tokens[tokens.length - 1] || '';
            if (FLOAT_TYPE_RE.test(lhsPart) && paramName) floatVars.add(paramName);
            if (STRING_TYPE_RE.test(lhsPart) && paramName) stringVars.add(paramName);
            if (
              opts.cloneValueParams &&
              paramName &&
              !hasRef &&
              PASS_BY_VAL_CONTAINER_RE.test(lhsPart)
            ) {
              valueContainers.push(paramName);
            }
            return paramName ? paramName + defPart : '';
          })
          .filter(Boolean)
          .join(', ');
        const clonePrefix =
          valueContainers.length > 0
            ? ' ' +
              valueContainers
                .map(
                  (n) =>
                    `${n} = Array.isArray(${n}) || (${n} && typeof ${n} === "object") ? structuredClone(${n}) : ${n};`
                )
                .join(' ')
            : '';
        if (isDirectCustomMethod) {
          return `${indent}${isStaticClassMethod ? 'static ' : ''}${fnName}(${params}) {${clonePrefix}`;
        }
        return `${indent}function ${fnName}(${params}) {${clonePrefix}`;
      });

      // C++ stack-allocated class instance: `Counter c(5);` or `Counter c;`
      for (const clsName of customClasses) {
        const esc = clsName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        line = line.replace(
          new RegExp(`^(\\s*)${esc}\\s+([A-Za-z_]\\w*)\\s*\\(([^)]*)\\)\\s*;\\s*$`),
          `$1let $2 = new ${clsName}($3);`
        );
        line = line.replace(
          new RegExp(`^(\\s*)${esc}\\s+([A-Za-z_]\\w*)\\s*;\\s*$`),
          `$1let $2 = new ${clsName}();`
        );
      }

      // Range-based `for (auto x : arr)` / Java `for (int x : arr)` -> tracked via `__ptr_x`
      const rangeForRe = new RegExp(
        `^(\\s*)for\\s*\\(\\s*(?:(?:const|final)\\s+)?${typePat}(?:\\s*[&*])?\\s+([A-Za-z_]\\w*)\\s*:\\s*([^)]+)\\)\\s*\\{`
      );
      line = line.replace(
        rangeForRe,
        '$1for (let [__ptr_$2, $2] of Array.from($3).map((__v, __k) => [__k, __v])) {'
      );

      // Track float/double & string local variable declarations before stripping types
      const trackDeclMatch = line.match(
        new RegExp(`^\\s*(?:(?:const|final|static)\\s+)?(${typePat})\\s+([A-Za-z_]\\w*)\\b`)
      );
      if (trackDeclMatch) {
        if (FLOAT_TYPE_RE.test(trackDeclMatch[1])) floatVars.add(trackDeclMatch[2]);
        if (STRING_TYPE_RE.test(trackDeclMatch[1])) stringVars.add(trackDeclMatch[2]);
      }

      // Class field declarations inside non-unwrapped JS class (`int val;` / `static int count = 0;`)
      if (isDirectCustomMethod && !line.includes('(')) {
        line = line
          .replace(
            new RegExp(`^(\\s*)(static\\s+)?${typePat}\\s+([A-Za-z_]\\w*)\\s*=\\s*(.+);\\s*$`),
            '$1$2$3 = $4;'
          )
          .replace(
            new RegExp(`^(\\s*)(static\\s+)?${typePat}\\s+([A-Za-z_]\\w*)\\s*;\\s*$`),
            '$1$2$3;'
          );
      }

      // Language-specific transforms (C++ STL / Java stdlib)
      if (opts.extraTransform) {
        line = opts.extraTransform(line, { stringVars, floatVars, customClasses });
      }

      // Shared STL / Java collection & string method normalization
      line = mapOutsideStrings(line, (seg) =>
        seg
          .replace(/\.size\(\)/g, '.length')
          .replace(/\.length\(\)/g, '.length')
          .replace(/\.empty\(\)/g, '.length === 0')
          .replace(/\.isEmpty\(\)/g, '.length === 0')
          .replace(/\.pop_back\(\)/g, '.pop()')
          .replace(/\.add\(/g, '.push(')
          .replace(/([A-Za-z_]\w*)\.count\(([^)]+)\)/g, '(($1 instanceof Set) ? ($1.has($2) ? 1 : 0) : (($2) in $1))')
          .replace(/([A-Za-z_]\w*)\.containsKey\(([^)]+)\)/g, '(($2) in $1)')
          .replace(/([A-Za-z_]\w*)\.put\(([^,]+),\s*([^)]+)\)/g, '$1[$2] = $3')
          .replace(/([A-Za-z_]\w*)\.get\(([^)]+)\)/g, '$1[$2]')
      );

      // C-style array declarations:
      // `int dp[2][3];`, `int a[5] = {1, 2};`, `int arr[] = {1, 2};`, `int dp[10];`
      line = line
        .replace(
          new RegExp(`^(\\s*)(?:const\\s+)?${typePat}\\s+([A-Za-z_]\\w*)\\[([^\\]]+)\\]\\[([^\\]]+)\\]\\s*;\\s*$`),
          '$1let $2 = Array.from({ length: $3 }, () => Array($4).fill(0));'
        )
        .replace(
          new RegExp(`^(\\s*)(?:const\\s+)?${typePat}\\s+([A-Za-z_]\\w*)\\[(?:[^\\]]*)\\]\\s*=\\s*(?:\\{([^}]*)\\}|\\[([^\\]]*)\\])\\s*;`),
          (_m, indent, name, braced, bracketed) => `${indent}let ${name} = [${braced ?? bracketed ?? ''}];`
        )
        .replace(
          new RegExp(`^(\\s*)(?:const\\s+)?${typePat}\\s+([A-Za-z_]\\w*)\\[([^\\]]+)\\]\\s*;\\s*$`),
          '$1let $2 = Array($3).fill(0);'
        );

      // Variable & standard C-style `for` declarations (including after `{` / `;` on single-line blocks)
      const varDeclRe = new RegExp(
        `(^|\\{|;|\\s)(?:(?:const|final|static)\\s+)?${typePat}\\s+([A-Za-z_]\\w*)\\s*=`,
        'g'
      );
      const uninitVarRe = new RegExp(
        `(^|\\{|;|\\s)(?:(?:const|final|static)\\s+)?${typePat}\\s+([A-Za-z_]\\w*)\\s*;`,
        'g'
      );
      const forTypeRe = new RegExp(
        `\\bfor\\s*\\(\\s*(?:(?:const|final)\\s+)?${typePat}\\s+`,
        'g'
      );
      line = line
        .replace(varDeclRe, (m, pfx, name, offset, full) => {
          // Only trigger at statement boundaries (`start`, `{`, `;`, or leading indent)
          const before = full.slice(0, offset + pfx.length);
          if (pfx === ' ' || pfx === '\t') {
            if (!/^\s+$/.test(before) && !/[{;]\s*$/.test(before)) return m;
          }
          return `${pfx}let ${name} =`;
        })
        .replace(uninitVarRe, (m, pfx, name, offset, full) => {
          const before = full.slice(0, offset + pfx.length);
          if (pfx === ' ' || pfx === '\t') {
            if (!/^\s+$/.test(before) && !/[{;]\s*$/.test(before)) return m;
          }
          return `${pfx}let ${name};`;
        })
        .replace(forTypeRe, 'for (let ');

      // Char arithmetic + integer division + math builtins
      line = rewriteCharArithmetic(line);
      line = rewriteIntegerDivision(line, floatVars);
      line = mapOutsideStrings(line, replaceMathBuiltins);

      return sanitizeStrictIdentifiers(line, CLIKE_STRICT_WORDS);
    })
    .join('\n');
}
