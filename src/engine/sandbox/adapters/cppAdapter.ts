import type { LanguageAdapter } from '../types';
import { splitTopLevelCommaList } from '../utils/lexerUtils';
import {
  convertBraceInitArrays,
  mapOutsideStrings,
  NESTED_ANGLES,
  rewriteBalancedMethodCalls,
  transpileCLikeSource,
  validateDelimitersAndQuotes,
} from './cLikeBase';

const VEC_LIST_RE = new RegExp(
  `(^|\\{|;|\\s)(?:(?:const|static)\\s+)?vector\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*=\\s*(?:\\{([^}]*)\\}|\\[([^\\]]*)\\])\\s*;`,
  'g'
);
const VEC_EMPTY_RE = new RegExp(
  `(^|\\{|;|\\s)(?:(?:const|static)\\s+)?vector\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*;`,
  'g'
);
const MAP_EMPTY_RE = new RegExp(
  `(^|\\{|;|\\s)(?:(?:const|static)\\s+)?(?:unordered_map|map)\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*;`,
  'g'
);
const SET_EMPTY_RE = new RegExp(
  `(^|\\{|;|\\s)(?:(?:const|static)\\s+)?(?:unordered_set|set)\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*;`,
  'g'
);
const STACK_EMPTY_RE = new RegExp(
  `(^|\\{|;|\\s)(?:(?:const|static)\\s+)?stack\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*;`,
  'g'
);
const QUEUE_EMPTY_RE = new RegExp(
  `(^|\\{|;|\\s)(?:(?:const|static)\\s+)?(?:queue|deque)\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*;`,
  'g'
);
const PQ_EMPTY_RE = new RegExp(
  `(^|\\{|;|\\s)(?:(?:const|static)\\s+)?priority_queue\\s*(${NESTED_ANGLES})\\s+([A-Za-z_]\\w*)\\s*;`,
  'g'
);
const PAIR_INIT_RE = new RegExp(
  `(^|\\{|;|\\s)(?:(?:const|static)\\s+)?pair\\s*${NESTED_ANGLES}\\s+([A-Za-z_]\\w*)\\s*=\\s*\\{([^,]+),\\s*([^}]+)\\}\\s*;`,
  'g'
);
const INLINE_VEC_CTOR_RE = new RegExp(
  `vector\\s*${NESTED_ANGLES}\\s*\\(([^,()]+),\\s*([^()]+)\\)`,
  'g'
);

const VEC_CTOR_HEAD_RE = new RegExp(
  `(?:(?:const|static)\\s+)?vector\\s*(${NESTED_ANGLES})\\s+([A-Za-z_]\\w*)\\s*\\(`
);

/**
 * Rewrites C++ vector constructors `vector<T> name(n)` and `vector<T> name(n, init)`
 * using balanced parentheses so expressions like `nums.size()` work cleanly.
 */
function rewriteVectorCtors(line: string): string {
  let cur = line;
  let searchFrom = 0;

  while (searchFrom < cur.length) {
    const slice = cur.slice(searchFrom);
    const m = VEC_CTOR_HEAD_RE.exec(slice);
    if (!m) break;

    const absStart = searchFrom + m.index;
    // Skip if preceded by identifier/word char or `=` / `,` inside params (`void f(vector<int> a)` won't match var ctor without `;`)
    if (absStart > 0 && /[A-Za-z0-9_]/.test(cur[absStart - 1])) {
      searchFrom = absStart + 1;
      continue;
    }
    const beforeTrim = cur.slice(0, absStart).trimEnd();
    if (beforeTrim && !/[{;]$/.test(beforeTrim)) {
      searchFrom = absStart + 1;
      continue;
    }

    const argsOpen = absStart + m[0].length;
    let cursor = argsOpen;
    let depth = 1;
    let inStr: string | null = null;
    while (cursor < cur.length && depth > 0) {
      const ch = cur[cursor];
      if (inStr) {
        if (ch === '\\') {
          cursor += 2;
          continue;
        }
        if (ch === inStr) inStr = null;
        cursor++;
        continue;
      }
      if (ch === '"' || ch === "'") {
        inStr = ch;
        cursor++;
        continue;
      }
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      cursor++;
    }

    if (depth !== 0) {
      searchFrom = absStart + 1;
      continue;
    }

    const afterParen = cur.slice(cursor).trimStart();
    if (!afterParen.startsWith(';')) {
      searchFrom = absStart + 1;
      continue;
    }

    const semiOffset = cur.indexOf(';', cursor);
    const angles = m[1];
    const varName = m[2];
    const argsRaw = cur.slice(argsOpen, cursor - 1);
    const args = splitTopLevelCommaList(argsRaw);
    const innerType = angles.slice(1, -1).trim();

    let rep: string;
    if (args.length >= 2) {
      const len = args[0];
      const init = args.slice(1).join(', ').replace(INLINE_VEC_CTOR_RE, 'Array($1).fill($2)');
      rep = `let ${varName} = Array.from({ length: ${len} }, () => structuredClone(${init}));`;
    } else if (args.length === 1) {
      const sz = args[0];
      if (/^(?:vector|set|unordered_set|deque|pair)\b/.test(innerType)) {
        rep = `let ${varName} = Array.from({ length: ${sz} }, () => []);`;
      } else if (/^string$/.test(innerType)) {
        rep = `let ${varName} = Array(${sz}).fill("");`;
      } else if (/\*$/.test(innerType)) {
        rep = `let ${varName} = Array(${sz}).fill(null);`;
      } else {
        rep = `let ${varName} = Array(${sz}).fill(0);`;
      }
    } else {
      rep = `let ${varName} = [];`;
    }

    cur = cur.slice(0, absStart) + rep + cur.slice(semiOffset + 1);
    searchFrom = absStart + rep.length;
  }

  return cur;
}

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

function boundaryCheck(full: string, offset: number, pfx: string): boolean {
  if (pfx === ' ' || pfx === '\t') {
    const before = full.slice(0, offset + pfx.length);
    return /^\s+$/.test(before) || /[{;]\s*$/.test(before);
  }
  return true;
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
        out = mapOutsideStrings(out, (seg) => seg.replace(/\.emplace_back\(/g, '.push_back('));
        out = rewritePushBack(out, ctx.stringVars);
        out = convertBraceInitArrays(out);
        out = rewriteBalancedMethodCalls(out, 'substr', (recv, args) =>
          args.length === 1 || args.length === 2 ? `__cl.substr(${recv}, ${args.join(', ')})` : null
        );
        out = rewriteBalancedMethodCalls(out, 'front', (recv, args) =>
          args.length === 0 ? `(Array.isArray(${recv}) ? ${recv}[0] : ${recv}.front())` : null
        );
        out = rewriteBalancedMethodCalls(out, 'back', (recv, args) =>
          args.length === 0 ? `(Array.isArray(${recv}) ? ${recv}[${recv}.length - 1] : ${recv}.back())` : null
        );

        out = mapOutsideStrings(out, (seg) =>
          seg
            .replace(/\bINT_MAX\b|\bLLONG_MAX\b/g, 'Infinity')
            .replace(/\bINT_MIN\b|\bLLONG_MIN\b/g, '-Infinity')
            .replace(/\bto_string\s*\(/g, 'String(')
            .replace(/\bprintf\s*\(/g, '__cl.printf(')
            .replace(/\bisalnum\s*\(/g, '__cl.isAlnum(')
            .replace(/\bisalpha\s*\(/g, '__cl.isAlpha(')
            .replace(/\bisdigit\s*\(/g, '__cl.isDigit(')
            .replace(/\bmake_pair\s*\(\s*([^,]+),\s*([^)]+)\)/g, '({ first: $1, second: $2 })')
            .replace(/\bmake_tuple\s*\(/g, '[')
            .replace(/\bget<(\d+)>\s*\(\s*([^)]+)\s*\)/g, '$2[$1]')
            .replace(/\baccumulate\s*\(\s*([A-Za-z_]\w*)\.begin\(\)\s*,\s*\1\.end\(\)\s*,\s*([^)]+)\)/g, '__cl.accumulate($1, $2)')
            .replace(/\bcount\s*\(\s*([A-Za-z_]\w*)\.begin\(\)\s*,\s*\1\.end\(\)\s*,\s*([^)]+)\)/g, '__cl.countVal($1, $2)')
            .replace(/\bfill\s*\(\s*([A-Za-z_]\w*)\.begin\(\)\s*,\s*\1\.end\(\)\s*,\s*([^)]+)\)/g, '$1.fill($2)')
            .replace(/\*min_element\s*\(\s*([A-Za-z_]\w*)\.begin\(\)\s*,\s*\1\.end\(\)\s*\)/g, '__cl.minVal($1)')
            .replace(/\*max_element\s*\(\s*([A-Za-z_]\w*)\.begin\(\)\s*,\s*\1\.end\(\)\s*\)/g, '__cl.maxVal($1)')
            .replace(/\blower_bound\s*\(\s*([A-Za-z_]\w*)\.begin\(\)\s*,\s*\1\.end\(\)\s*,\s*([^)]+)\)\s*-\s*\1\.begin\(\)/g, '__cl.lowerBound($1, $2)')
            .replace(/\blower_bound\s*\(\s*([A-Za-z_]\w*)\.begin\(\)\s*,\s*\1\.end\(\)\s*,\s*([^)]+)\)/g, '__cl.lowerBound($1, $2)')
            .replace(/\bupper_bound\s*\(\s*([A-Za-z_]\w*)\.begin\(\)\s*,\s*\1\.end\(\)\s*,\s*([^)]+)\)\s*-\s*\1\.begin\(\)/g, '__cl.upperBound($1, $2)')
            .replace(/\bupper_bound\s*\(\s*([A-Za-z_]\w*)\.begin\(\)\s*,\s*\1\.end\(\)\s*,\s*([^)]+)\)/g, '__cl.upperBound($1, $2)')
            .replace(/\bswap\s*\(([^()]+)\)/g, (m, inner) => {
              const args = splitTopLevelCommaList(inner);
              return args.length === 2 ? `[${args[0]}, ${args[1]}] = [${args[1]}, ${args[0]}]` : m;
            })
            .replace(
              /\bsort\s*\(\s*([A-Za-z_]\w*)\.begin\(\)\s*,\s*\1\.end\(\)\s*,\s*greater<[^>]+>\(\)\s*\)/g,
              '__cl.sort($1, true)'
            )
            .replace(
              /\bsort\s*\(\s*([A-Za-z_]\w*)\.begin\(\)\s*,\s*\1\.end\(\)\s*\)/g,
              '__cl.sort($1, false)'
            )
            .replace(
              /\breverse\s*\(\s*([A-Za-z_]\w*)\.begin\(\)\s*,\s*\1\.end\(\)\s*\)/g,
              '$1.reverse()'
            )
            .replace(/([=(,]\s*)\{([^}:;]+)\}(?=\s*[),;])/g, '$1[$2]')
        );

        out = out
          .replace(MAP_EMPTY_RE, (m, pfx, name, off, full) =>
            boundaryCheck(full, off, pfx) ? `${pfx}let ${name} = __cl.defaultMap(0);` : m
          )
          .replace(SET_EMPTY_RE, (m, pfx, name, off, full) =>
            boundaryCheck(full, off, pfx) ? `${pfx}let ${name} = __cl.set();` : m
          )
          .replace(STACK_EMPTY_RE, (m, pfx, name, off, full) =>
            boundaryCheck(full, off, pfx) ? `${pfx}let ${name} = __cl.stack();` : m
          )
          .replace(QUEUE_EMPTY_RE, (m, pfx, name, off, full) =>
            boundaryCheck(full, off, pfx) ? `${pfx}let ${name} = __cl.queue();` : m
          )
          .replace(PQ_EMPTY_RE, (m, pfx, angles, name, off, full) =>
            boundaryCheck(full, off, pfx)
              ? `${pfx}let ${name} = __cl.pq(${/greater\s*</.test(angles) ? 'true' : 'false'});`
              : m
          )
          .replace(PAIR_INIT_RE, (m, pfx, name, f, s, off, full) =>
            boundaryCheck(full, off, pfx) ? `${pfx}let ${name} = { first: ${f}, second: ${s} };` : m
          )
          .replace(VEC_LIST_RE, (m, pfx, name, braced, bracketed, off, full) =>
            boundaryCheck(full, off, pfx)
              ? `${pfx}let ${name} = [${braced ?? bracketed ?? ''}];`
              : m
          );
        out = rewriteVectorCtors(out)
          .replace(VEC_EMPTY_RE, (m, pfx, name, off, full) =>
            boundaryCheck(full, off, pfx) ? `${pfx}let ${name} = [];` : m
          )
          .replace(/^(\s*)string\s+([A-Za-z_]\w*)\s*;\s*$/g, '$1let $2 = "";')
          .replace(/return\s*\{([^}:;]*)\}\s*;/g, 'return [$1];');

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
