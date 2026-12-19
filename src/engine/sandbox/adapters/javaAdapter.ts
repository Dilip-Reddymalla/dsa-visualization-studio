import type { LanguageAdapter } from '../types';
import { transpileCLikeSource, validateDelimitersAndQuotes } from './cLikeBase';

export const javaAdapter: LanguageAdapter = {
  id: 'java',
  label: 'Java',
  syntaxLang: 'java',
  validateSyntax: (source) => validateDelimitersAndQuotes(source, '//'),
  exampleCode: `public class Main {
  static int maxValue(int[] arr) {
    int best = arr[0];
    for (int i = 1; i < arr.length; i++) {
      if (arr[i] > best) best = arr[i];
    }
    return best;
  }

  public static void main(String[] args) {
    System.out.println("Max = " + maxValue(input.arr));
  }
}`,
  transpileToJs: (source) =>
    transpileCLikeSource(source, {
      stripStdPrefix: false,
      unwrapOuterClass: true,
      extraTransform: (line) =>
        line
          .replace(/System\.out\.println?\s*\(/g, 'log(')
          .replace(/\bInteger\.MAX_VALUE\b/g, 'Infinity')
          .replace(/\bInteger\.MIN_VALUE\b/g, '-Infinity')
          .replace(/Map<[^>]+>\s+([A-Za-z_]\w*)\s*=\s*new\s+HashMap<[^>]*>\(\)\s*;/g, 'const $1 = {};')
          .replace(/List<[^>]+>\s+([A-Za-z_]\w*)\s*=\s*new\s+ArrayList<[^>]*>\(\)\s*;/g, 'const $1 = [];')
          .replace(/int\[\]\s+([A-Za-z_]\w*)\s*=\s*(?:new\s+int\[\]\s*)?\{([^}]*)\}\s*;/g, 'const $1 = [$2];')
          .replace(/new\s+int\[\]\s*\{([^}]*)\}/g, '[$1]'),
    }),
};
