import { transform } from 'sucrase';
import { SandboxError } from '../errors';
import type { LanguageAdapter } from '../types';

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
  transpileToJs: (source) => {
    let js: string;
    try {
      js = transform(source, {
        transforms: ['typescript'],
        disableESTransforms: true,
      }).code;
    } catch (err) {
      const e = err as { message?: string; loc?: { line?: number; column?: number } };
      throw new SandboxError(
        e.message ?? 'Invalid TypeScript syntax',
        'syntax',
        e.loc?.line,
        e.loc?.column
      );
    }

    // Track single-variable `for (const/let x of arr)` index pointer automatically
    return js.replace(
      /^(\s*)for\s*\(\s*(?:const|let|var)\s+([A-Za-z_]\w*)\s+of\s+(.+)\)\s*\{/gm,
      '$1for (let [__ptr_$2, $2] of Array.from($3).map((__v, __k) => [__k, __v])) {'
    );
  },
};
