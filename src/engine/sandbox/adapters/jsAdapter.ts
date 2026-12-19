import type { LanguageAdapter } from '../types';
import {
  splitTopLevelCommaList,
  stripCBlockCommentsLineAligned,
  stripLineComment,
  validateDelimitersAndQuotes,
} from '../utils/lexerUtils';

export const jsAdapter: LanguageAdapter = {
  id: 'js',
  label: 'JS / TS',
  syntaxLang: 'ts',
  exampleCode: `function maxValue(arr) {
  let best = arr[0];
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] > best) best = arr[i];
  }
  return best;
}

const ans = maxValue(input.arr);
log("Max =", ans);`,
  validateSyntax: (source) => validateDelimitersAndQuotes(source, '//'),
  transpileToJs: (source) => {
    return stripCBlockCommentsLineAligned(source)
      .split(/\r?\n/)
      .map((rawLine) => {
        const line = stripLineComment(rawLine, '//');
        if (!line.trim()) return '';

        // Strip TypeScript parameter and return types on function declarations
        let out = line.replace(
          /^(\s*function\s+[A-Za-z_]\w*\s*)\(([^)]*)\)\s*(?::\s*[^{]+)?(\{.*)$/,
          (_m, fnHead, params: string, brace: string) => {
            const cleanParams = splitTopLevelCommaList(params)
              .map((p) => p.replace(/:\s*[^=]+(?==|$)/, '').trim())
              .filter(Boolean)
              .join(', ');
            return `${fnHead}(${cleanParams}) ${brace}`;
          }
        );

        // Strip TypeScript variable annotations like `const seen: Record<number, number> = {};`
        out = out.replace(/^(\s*(?:const|let|var)\s+[A-Za-z_]\w*)\s*:\s*[^=]+=/, '$1 =');

        // Upgrade `for (const x of arr)` -> `for (let [__ptr_x, x] of Array.from(arr)...)` for bar highlighting
        out = out.replace(
          /^(\s*)for\s*\(\s*(?:const|let|var)\s+([A-Za-z_]\w*)\s+of\s+(.+)\)\s*\{/,
          '$1for (let [__ptr_$2, $2] of Array.from($3).map((__v, __k) => [__k, __v])) {'
        );

        return out;
      })
      .join('\n');
  },
};
