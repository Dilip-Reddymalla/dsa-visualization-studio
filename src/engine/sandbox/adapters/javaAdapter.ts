import type { LanguageAdapter } from '../types';
import {
  mapOutsideStrings,
  NESTED_ANGLES,
  transpileCLikeSource,
  validateDelimitersAndQuotes,
} from './cLikeBase';

const JAVA_MAP_RE = new RegExp(
  `(?:Hash|Tree|LinkedHash)?Map\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*=\\s*new\\s+(?:HashMap|TreeMap|LinkedHashMap)(?:\\s*${NESTED_ANGLES}|<\\s*>)\\s*\\(\\)\\s*;`,
  'g'
);
const JAVA_LIST_RE = new RegExp(
  `(?:Array|Linked)?List\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*=\\s*new\\s+(?:ArrayList|LinkedList)(?:\\s*${NESTED_ANGLES}|<\\s*>)\\s*\\(\\)\\s*;`,
  'g'
);
const JAVA_SET_RE = new RegExp(
  `(?:Hash|Tree|LinkedHash)?Set\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*=\\s*new\\s+(?:HashSet|TreeSet|LinkedHashSet)(?:\\s*${NESTED_ANGLES}|<\\s*>)\\s*\\(\\)\\s*;`,
  'g'
);
const JAVA_CLONE_LIST_RE = new RegExp(
  `new\\s+(?:ArrayList|LinkedList)(?:\\s*${NESTED_ANGLES}|<\\s*>)\\s*\\(([^)]+)\\)`,
  'g'
);
const JAVA_EMPTY_LIST_RE = new RegExp(
  `new\\s+(?:ArrayList|LinkedList)(?:\\s*${NESTED_ANGLES}|<\\s*>)\\s*\\(\\)`,
  'g'
);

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
      extraTransform: (line) => {
        const pre = line
          .replace(/System\.out\.println?\s*\(/g, 'log(')
          .replace(
            /([A-Za-z_]\w*)\.equals\s*\(([^)]+)\)/g,
            '($1 === $2)'
          )
          .replace(
            /([A-Za-z_]\w*)\.getOrDefault\s*\(([^,]+),\s*([^)]+)\)/g,
            '__cl.getOrDef($1, $2, $3)'
          )
          .replace(
            /new\s+StringBuilder\s*\(([^)]*)\)/g,
            '__cl.sb($1)'
          );
        return mapOutsideStrings(pre, (seg) =>
          seg
            .replace(/\bInteger\.MAX_VALUE\b/g, 'Infinity')
            .replace(/\bInteger\.MIN_VALUE\b/g, '-Infinity')
            .replace(/\bInteger\.parseInt\s*\(/g, 'parseInt(')
            .replace(/\bString\.valueOf\s*\(/g, 'String(')
            .replace(/\.charAt\s*\(([^)]+)\)/g, '[$1]')
            .replace(/([A-Za-z_]\w*)\.remove\s*\(([^)]+)\)/g, '__cl.remove($1, $2)')
            .replace(JAVA_MAP_RE, 'let $1 = {};')
            .replace(JAVA_LIST_RE, 'let $1 = [];')
            .replace(JAVA_SET_RE, 'let $1 = __cl.set();')
            .replace(JAVA_CLONE_LIST_RE, 'structuredClone($1)')
            .replace(JAVA_EMPTY_LIST_RE, '[]')
            .replace(
              /new\s+(?:int|long|double|boolean|String)\s*\[([^\]]+)\]\[([^\]]+)\]/g,
              'Array.from({ length: $1 }, () => Array($2).fill(0))'
            )
            .replace(
              /new\s+(?:int|long|double|boolean|String)\s*\[\]\s*\{([^}]*)\}/g,
              '[$1]'
            )
            .replace(
              /new\s+(?:int|long|double|boolean|String)\s*\[([^\]]+)\]/g,
              'Array($1).fill(0)'
            )
            .replace(
              /(?:int|long|double|boolean|String)\[\]\s+([A-Za-z_]\w*)\s*=\s*\{([^}]*)\}\s*;/g,
              'let $1 = [$2];'
            )
        );
      },
    }),
};
