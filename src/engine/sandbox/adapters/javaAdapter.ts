import type { LanguageAdapter } from '../types';
import {
  convertBraceInitArrays,
  mapOutsideStrings,
  NESTED_ANGLES,
  rewriteBalancedMethodCalls,
  transpileCLikeSource,
  validateDelimitersAndQuotes,
} from './cLikeBase';

const JAVA_MAP_RE = new RegExp(
  `(^|\\{|;|\\s)(?:(?:Hash|Tree|LinkedHash)?Map)\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*=\\s*new\\s+(?:HashMap|TreeMap|LinkedHashMap)(?:\\s*${NESTED_ANGLES}|<\\s*>)\\s*\\(\\)\\s*;`,
  'g'
);
const JAVA_LIST_RE = new RegExp(
  `(^|\\{|;|\\s)(?:(?:Array|Linked)?List)\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*=\\s*new\\s+(?:ArrayList|LinkedList)(?:\\s*${NESTED_ANGLES}|<\\s*>)\\s*\\(\\)\\s*;`,
  'g'
);
const JAVA_SET_RE = new RegExp(
  `(^|\\{|;|\\s)(?:(?:Hash|Tree|LinkedHash)?Set)\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*=\\s*new\\s+(?:HashSet|TreeSet|LinkedHashSet)(?:\\s*${NESTED_ANGLES}|<\\s*>)\\s*\\(\\)\\s*;`,
  'g'
);
const JAVA_STACK_RE = new RegExp(
  `(^|\\{|;|\\s)Stack\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*=\\s*new\\s+Stack(?:\\s*${NESTED_ANGLES}|<\\s*>)\\s*\\(\\)\\s*;`,
  'g'
);
const JAVA_QUEUE_RE = new RegExp(
  `(^|\\{|;|\\s)(?:Queue|Deque|ArrayDeque)\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*=\\s*new\\s+(?:ArrayDeque|LinkedList)(?:\\s*${NESTED_ANGLES}|<\\s*>)\\s*\\(\\)\\s*;`,
  'g'
);
const JAVA_PQ_RE = new RegExp(
  `(^|\\{|;|\\s)PriorityQueue\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*=\\s*new\\s+PriorityQueue(?:\\s*${NESTED_ANGLES}|<\\s*>)\\s*\\(([^;]*)\\)\\s*;`,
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

function boundaryCheck(full: string, offset: number, pfx: string): boolean {
  if (pfx === ' ' || pfx === '\t') {
    const before = full.slice(0, offset + pfx.length);
    return /^\s+$/.test(before) || /[{;]\s*$/.test(before);
  }
  return true;
}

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
        let out = convertBraceInitArrays(line);
        out = mapOutsideStrings(out, (seg) =>
          seg
            .replace(JAVA_CLONE_LIST_RE, 'structuredClone($1)')
            .replace(JAVA_EMPTY_LIST_RE, '[]')
            .replace(/\bInteger::sum\b/g, '((__a, __b) => __a + __b)')
            .replace(/(\([^)]*\)|[A-Za-z_]\w*)\s*->\s*/g, '$1 => ')
        );

        out = rewriteBalancedMethodCalls(out, 'equals', (recv, args, negated) =>
          args.length === 1 ? (negated ? `(${recv} !== ${args[0]})` : `(${recv} === ${args[0]})`) : null
        );
        out = rewriteBalancedMethodCalls(out, 'getOrDefault', (recv, args) =>
          args.length === 2 ? `__cl.getOrDef(${recv}, ${args[0]}, ${args[1]})` : null
        );
        out = rewriteBalancedMethodCalls(out, 'computeIfAbsent', (recv, args) =>
          args.length === 2 ? `__cl.computeIfAbsent(${recv}, ${args[0]}, ${args[1]})` : null
        );
        out = rewriteBalancedMethodCalls(out, 'merge', (recv, args) =>
          args.length === 3 ? `__cl.mergeMap(${recv}, ${args[0]}, ${args[1]}, ${args[2]})` : null
        );
        out = rewriteBalancedMethodCalls(out, 'remove', (recv, args) =>
          args.length === 1 ? `__cl.remove(${recv}, ${args[0]})` : null
        );
        out = rewriteBalancedMethodCalls(out, 'charAt', (recv, args) =>
          args.length === 1 ? `${recv}[${args[0]}]` : null
        );

        out = out
          .replace(/System\.out\.println?\s*\(/g, 'log(')
          .replace(/\bString\.format\s*\(/g, '__cl.format(')
          .replace(/\bCollections\.min\s*\(/g, '__cl.minVal(')
          .replace(/\bCollections\.max\s*\(/g, '__cl.maxVal(')
          .replace(/\.toCharArray\(\)/g, '.split("")')
          .replace(/new\s+StringBuilder\s*\(([^)]*)\)/g, '__cl.sb($1)')
          .replace(/\bArrays\.fill\s*\(\s*([^,]+),\s*([^)]+)\)/g, '$1.fill($2)')
          .replace(/\bArrays\.sort\s*\(\s*([^,)]+)\s*\)/g, '__cl.sort($1, false)')
          .replace(/\bArrays\.sort\s*\(\s*([^,]+),\s*([^;)]+)\)/g, '$1.sort($2)')
          .replace(/\bCollections\.sort\s*\(\s*([^,)]+)\s*\)/g, '__cl.sort($1, false)')
          .replace(/\bCollections\.reverse\s*\(\s*([^)]+)\)/g, '$1.reverse()');

        out = out
          .replace(JAVA_MAP_RE, (m, pfx, name, off, full) =>
            boundaryCheck(full, off, pfx) ? `${pfx}let ${name} = {};` : m
          )
          .replace(JAVA_LIST_RE, (m, pfx, name, off, full) =>
            boundaryCheck(full, off, pfx) ? `${pfx}let ${name} = [];` : m
          )
          .replace(JAVA_SET_RE, (m, pfx, name, off, full) =>
            boundaryCheck(full, off, pfx) ? `${pfx}let ${name} = __cl.set();` : m
          )
          .replace(JAVA_STACK_RE, (m, pfx, name, off, full) =>
            boundaryCheck(full, off, pfx) ? `${pfx}let ${name} = __cl.stack();` : m
          )
          .replace(JAVA_QUEUE_RE, (m, pfx, name, off, full) =>
            boundaryCheck(full, off, pfx) ? `${pfx}let ${name} = __cl.queue();` : m
          )
          .replace(JAVA_PQ_RE, (m, pfx, name, cmpArg: string, off, full) => {
            if (!boundaryCheck(full, off, pfx)) return m;
            const c = cmpArg.trim().replace(/\s*->\s*/g, ' => ');
            if (!c) return `${pfx}let ${name} = __cl.pq(true);`;
            if (/Collections\.reverseOrder\(\)/.test(c)) return `${pfx}let ${name} = __cl.pq(false);`;
            return `${pfx}let ${name} = __cl.pq(true, ${c});`;
          });

        return mapOutsideStrings(out, (seg) =>
          seg
            .replace(/\bInteger\.MAX_VALUE\b/g, 'Infinity')
            .replace(/\bInteger\.MIN_VALUE\b/g, '-Infinity')
            .replace(/\bInteger\.parseInt\s*\(/g, 'parseInt(')
            .replace(/\bString\.valueOf\s*\(/g, 'String(')
            .replace(/\bCharacter\.isLetterOrDigit\s*\(/g, '__cl.isAlnum(')
            .replace(/\bCharacter\.isLetter\s*\(/g, '__cl.isAlpha(')
            .replace(/\bCharacter\.isDigit\s*\(/g, '__cl.isDigit(')
            .replace(JAVA_CLONE_LIST_RE, 'structuredClone($1)')
            .replace(JAVA_EMPTY_LIST_RE, '[]')
            .replace(
              /new\s+(?:int|long|double|boolean|String|TrieNode|Node)\s*\[([^\]]+)\]\[([^\]]+)\]/g,
              'Array.from({ length: $1 }, () => Array($2).fill(0))'
            )
            .replace(
              /new\s+(?:int|long|double|boolean|String|TrieNode|Node)\s*\[\]\[\]\s*\[([^\]]+)\]/g,
              '[$1]'
            )
            .replace(
              /new\s+(?:int|long|double|boolean|String|TrieNode|Node)\s*\[\]\s*(?:\{([^}]*)\}|\[([^\]]*)\])/g,
              (_m, b1, b2) => `[${b1 ?? b2 ?? ''}]`
            )
            .replace(
              /new\s+(?:int|long|double|boolean|String|TrieNode|Node)\s*\[([^\]]+)\]/g,
              'Array($1).fill(0)'
            )
            .replace(
              /(?:int|long|double|boolean|String)\[\]\[\]\s+([A-Za-z_]\w*)\s*=\s*\[([^\]]+)\]\s*;/g,
              'let $1 = [$2];'
            )
            .replace(
              /(?:int|long|double|boolean|String)\[\]\s+([A-Za-z_]\w*)\s*=\s*(?:\{([^}]*)\}|\[([^\]]*)\])\s*;/g,
              (_m, name, b1, b2) => `let ${name} = [${b1 ?? b2 ?? ''}];`
            )
        );
      },
    }),
};
