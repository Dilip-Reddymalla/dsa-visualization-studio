import type { LanguageAdapter } from '../types';
import {
  mapOutsideStrings,
  NESTED_ANGLES,
  transpileCLikeSource,
  validateDelimitersAndQuotes,
} from './cLikeBase';

const VEC_LIST_RE = new RegExp(
  `^(\\s*)(?:(?:const|static)\\s+)?vector\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*=\\s*\\{([^}]*)\\}\\s*;\\s*$`
);
const VEC_FILL_RE = new RegExp(
  `^(\\s*)(?:(?:const|static)\\s+)?vector\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*\\(([^,()]+),\\s*(.+)\\)\\s*;\\s*$`
);
const VEC_SIZE_RE = new RegExp(
  `^(\\s*)(?:(?:const|static)\\s+)?vector\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*\\(([^()]+)\\)\\s*;\\s*$`
);
const VEC_EMPTY_RE = new RegExp(
  `^(\\s*)(?:(?:const|static)\\s+)?vector\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*;\\s*$`
);
const MAP_EMPTY_RE = new RegExp(
  `^(\\s*)(?:(?:const|static)\\s+)?(?:unordered_map|map)\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*;\\s*$`
);
const SET_EMPTY_RE = new RegExp(
  `^(\\s*)(?:(?:const|static)\\s+)?(?:unordered_set|set)\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*;\\s*$`
);
const STACK_EMPTY_RE = new RegExp(
  `^(\\s*)(?:(?:const|static)\\s+)?stack\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*;\\s*$`
);
const QUEUE_EMPTY_RE = new RegExp(
  `^(\\s*)(?:(?:const|static)\\s+)?queue\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*;\\s*$`
);
const PAIR_INIT_RE = new RegExp(
  `^(\\s*)(?:(?:const|static)\\s+)?pair\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*=\\s*\\{([^,]+),\\s*([^}]+)\\}\\s*;\\s*$`
);
const INLINE_VEC_CTOR_RE = new RegExp(
  `vector\\s*${NESTED_ANGLES}\\s*\\(([^,()]+),\\s*([^()]+)\\)`,
  'g'
);

/**
 * Splits a `cout << a << b` expression by top-level `<<` tokens outside strings and parens.
 */
function splitShiftLeft(expr: string): string[] {
  const parts: string[] = [];
  let cur = '';
  let paren = 0;
  let bracket = 0;
  let inStr: string | null = null;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (inStr) {
      cur += ch;
      if (ch === '\\' && i + 1 < expr.length) {
        cur += expr[i + 1];
        i++;
        continue;
      }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      inStr = ch;
      cur += ch;
      continue;
    }
    if (ch === '(') paren++;
    else if (ch === ')') paren = Math.max(0, paren - 1);
    else if (ch === '[') bracket++;
    else if (ch === ']') bracket = Math.max(0, bracket - 1);

    if (ch === '<' && expr[i + 1] === '<' && paren === 0 && bracket === 0) {
      if (cur.trim()) parts.push(cur.trim());
      cur = '';
      i++;
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

/**
 * Rewrites `cout << ...;` statements anywhere on a line into `log("" + ...);`.
 */
function rewriteCoutAnywhere(line: string): string {
  const m = line.match(/\bcout\s*<</);
  if (!m || m.index === undefined) return line;
  const start = m.index;
  // Find terminating `;` outside strings
  let end = -1;
  let inStr: string | null = null;
  for (let i = start; i < line.length; i++) {
    const ch = line[i];
    if (inStr) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'") inStr = ch;
    else if (ch === ';') {
      end = i;
      break;
    }
  }
  const stmtEnd = end === -1 ? line.length : end + 1;
  const coutBody = line
    .slice(start, stmtEnd)
    .replace(/^cout\s*<<\s*/, '')
    .replace(/;?\s*$/, '');
  const parts = splitShiftLeft(coutBody).filter(
    (s) => s && s !== 'endl' && s !== "'\\n'" && s !== '"\\n"'
  );
  const replacement = parts.length > 0 ? `log("" + (${parts.join(') + (')}));` : '';
  return line.slice(0, start) + replacement + line.slice(stmtEnd);
}

/**
 * Rewrites `.push_back(arg)` into `.push(structuredClone(arg))` or string concatenation
 * when the receiver is a known `string` variable.
 */
function rewritePushBack(line: string, stringVars: Set<string>): string {
  let out = '';
  let i = 0;
  const marker = '.push_back(';

  while (i < line.length) {
    const idx = line.indexOf(marker, i);
    if (idx === -1) {
      out += line.slice(i);
      break;
    }

    const before = line.slice(i, idx);
    const recvMatch = before.match(/([A-Za-z_]\w*)$/);
    const recvName = recvMatch ? recvMatch[1] : '';

    let cursor = idx + marker.length;
    let depth = 1;
    let inStr: string | null = null;
    let arg = '';

    while (cursor < line.length && depth > 0) {
      const ch = line[cursor];
      if (inStr) {
        arg += ch;
        if (ch === '\\' && cursor + 1 < line.length) {
          arg += line[cursor + 1];
          cursor += 2;
          continue;
        }
        if (ch === inStr) inStr = null;
        cursor++;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        inStr = ch;
        arg += ch;
        cursor++;
        continue;
      }
      if (ch === '(') depth++;
      else if (ch === ')') {
        depth--;
        if (depth === 0) {
          cursor++;
          break;
        }
      }
      arg += ch;
      cursor++;
    }

    const trimmedArg = arg.trim();
    if (recvName && stringVars.has(recvName)) {
      out += before.slice(0, before.length - recvName.length);
      out += `${recvName} += String(${trimmedArg})`;
    } else {
      out += before;
      if (trimmedArg.startsWith('{') && trimmedArg.endsWith('}')) {
        out += `.push(structuredClone([${trimmedArg.slice(1, -1)}]))`;
      } else if (trimmedArg) {
        out += `.push(structuredClone(${trimmedArg}))`;
      } else {
        out += `.push()`;
      }
    }
    i = cursor;
  }

  return out;
}

export const cppAdapter: LanguageAdapter = {
  id: 'cpp',
  label: 'C++',
  syntaxLang: 'cpp',
  validateSyntax: (source) => validateDelimitersAndQuotes(source, '//'),
  exampleCode: `#include <iostream>
#include <vector>
using namespace std;

int maxValue(const vector<int>& arr) {
  int best = arr[0];
  for (size_t i = 1; i < arr.size(); ++i) {
    if (arr[i] > best) best = arr[i];
  }
  return best;
}

int main() {
  cout << "Max = " << maxValue(input.arr) << endl;
  return 0;
}`,
  transpileToJs: (source) =>
    transpileCLikeSource(source, {
      stripStdPrefix: true,
      unwrapOuterClass: true,
      cloneValueParams: true,
      extraTransform: (line, ctx) => {
        let out = rewriteCoutAnywhere(line);
        out = rewritePushBack(out, ctx.stringVars);

        out = mapOutsideStrings(out, (seg) =>
          seg
            .replace(/\bINT_MAX\b|\bLLONG_MAX\b/g, 'Infinity')
            .replace(/\bINT_MIN\b|\bLLONG_MIN\b/g, '-Infinity')
            .replace(/\bto_string\s*\(/g, 'String(')
            .replace(/\bprintf\s*\(/g, '__cl.printf(')
            .replace(/\bmake_pair\s*\(\s*([^,]+),\s*([^)]+)\)/g, '({ first: $1, second: $2 })')
            .replace(/\bswap\s*\(\s*([^,]+),\s*([^)]+)\)/g, '([$1, $2] = [$2, $1])')
            .replace(
              /\bsort\s*\(\s*([A-Za-z_]\w*)\.begin\(\)\s*,\s*\1\.end\(\)\s*,\s*greater<[^>]+>\(\)\s*\)/g,
              '$1.sort((__a, __b) => __b - __a)'
            )
            .replace(
              /\bsort\s*\(\s*([A-Za-z_]\w*)\.begin\(\)\s*,\s*\1\.end\(\)\s*\)/g,
              '$1.sort((__a, __b) => __a - __b)'
            )
            .replace(
              /\breverse\s*\(\s*([A-Za-z_]\w*)\.begin\(\)\s*,\s*\1\.end\(\)\s*\)/g,
              '$1.reverse()'
            )
            .replace(/\b([A-Za-z_]\w*)\.back\(\)/g, '($1[$1.length - 1])')
            .replace(/\b([A-Za-z_]\w*)\.front\(\)/g, '($1[0])')
            .replace(/([=(,]\s*)\{([^}:;]+)\}(?=\s*[),;])/g, '$1[$2]')
        );

        out = out
          .replace(MAP_EMPTY_RE, '$1let $2 = __cl.defaultMap(0);')
          .replace(SET_EMPTY_RE, '$1let $2 = __cl.set();')
          .replace(STACK_EMPTY_RE, '$1let $2 = __cl.stack();')
          .replace(QUEUE_EMPTY_RE, '$1let $2 = __cl.queue();')
          .replace(PAIR_INIT_RE, '$1let $2 = { first: $3, second: $4 };')
          .replace(VEC_LIST_RE, '$1let $2 = [$3];')
          .replace(VEC_FILL_RE, (_m, indent, name, len, init) => {
            const inner = String(init).replace(INLINE_VEC_CTOR_RE, 'Array($1).fill($2)');
            return `${indent}let ${name} = Array.from({ length: ${len} }, () => structuredClone(${inner}));`;
          })
          .replace(VEC_SIZE_RE, '$1let $2 = Array($3).fill(0);')
          .replace(VEC_EMPTY_RE, '$1let $2 = [];')
          .replace(/^(\s*)(?:string)\s+([A-Za-z_]\w*)\s*;\s*$/g, '$1let $2 = "";')
          .replace(/return\s*\{([^}]*)\}\s*;/g, 'return [$1];');

        // Also handle string.pop_back() when receiver is tracked string
        for (const sVar of ctx.stringVars) {
          out = out.replace(
            new RegExp(`\\b${sVar}\\.pop_back\\(\\)`, 'g'),
            `(${sVar} = ${sVar}.slice(0, -1))`
          );
        }

        return out;
      },
    }),
};
