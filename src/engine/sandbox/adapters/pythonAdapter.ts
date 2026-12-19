import type { LanguageAdapter } from '../types';
import {
  replaceMathBuiltins,
  splitTopLevelCommaList,
  stripLineComment,
  validateDelimitersAndQuotes,
} from '../utils/lexerUtils';

/**
 * Scanner-based Python f-string converter (handles nested `{...}`, quotes,
 * format specifiers like `{x:.2f}`, and escapes backticks/`${` safely).
 */
function convertPythonFStrings(input: string, convertSubExpr: (e: string) => string): string {
  let out = '';
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    const next = input[i + 1];

    // Match f"..." or f'...' (or rf"..." / fr"...")
    const isFPrefix =
      (ch === 'f' || ch === 'F') &&
      (next === '"' || next === "'") &&
      (i === 0 || !/[A-Za-z0-9_]/.test(input[i - 1]));

    if (isFPrefix) {
      const quote = next;
      i += 2; // skip f and opening quote
      let body = '';

      while (i < input.length) {
        const c = input[i];
        if (c === '\\' && i + 1 < input.length) {
          body += c + input[i + 1];
          i += 2;
          continue;
        }
        if (c === quote) {
          i += 1;
          break;
        }
        if (c === '{') {
          // Escaped `{{` in Python f-string -> literal `{`
          if (input[i + 1] === '{') {
            body += '{';
            i += 2;
            continue;
          }
          // Scan balanced `{ ... }` expression respecting nested strings & braces
          i += 1;
          let depth = 1;
          let expr = '';
          let innerQuote: string | null = null;
          while (i < input.length && depth > 0) {
            const ec = input[i];
            if (innerQuote) {
              expr += ec;
              if (ec === innerQuote && input[i - 1] !== '\\') innerQuote = null;
              i++;
              continue;
            }
            if (ec === '"' || ec === "'") {
              innerQuote = ec;
              expr += ec;
              i++;
              continue;
            }
            if (ec === '{') depth++;
            else if (ec === '}') {
              depth--;
              if (depth === 0) {
                i++;
                break;
              }
            }
            expr += ec;
            i++;
          }
          // Strip Python format specifier `:...` at top-level of expr if present
          const cleanExpr = stripFormatSpecifier(expr).trim();
          body += `\${${convertSubExpr(cleanExpr)}}`;
          continue;
        }
        if (c === '}' && input[i + 1] === '}') {
          body += '}';
          i += 2;
          continue;
        }
        if (c === '`' || (c === '$' && input[i + 1] === '{')) {
          body += '\\' + c;
          i++;
          continue;
        }
        body += c;
        i++;
      }

      out += `\`${body}\``;
      continue;
    }

    // Normal string literal — copy verbatim without touching inner f-like text
    if (ch === '"' || ch === "'") {
      const q = ch;
      out += q;
      i++;
      while (i < input.length) {
        const c = input[i];
        out += c;
        if (c === '\\' && i + 1 < input.length) {
          out += input[i + 1];
          i += 2;
          continue;
        }
        i++;
        if (c === q) break;
      }
      continue;
    }

    out += ch;
    i++;
  }

  return out;
}

function stripFormatSpecifier(expr: string): string {
  let paren = 0;
  let bracket = 0;
  let brace = 0;
  let inStr: string | null = null;
  for (let i = 0; i < expr.length; i++) {
    const c = expr[i];
    if (inStr) {
      if (c === inStr && expr[i - 1] !== '\\') inStr = null;
      continue;
    }
    if (c === '"' || c === "'") inStr = c;
    else if (c === '(') paren++;
    else if (c === ')') paren = Math.max(0, paren - 1);
    else if (c === '[') bracket++;
    else if (c === ']') bracket = Math.max(0, bracket - 1);
    else if (c === '{') brace++;
    else if (c === '}') brace = Math.max(0, brace - 1);
    else if (c === ':' && paren === 0 && bracket === 0 && brace === 0) {
      return expr.slice(0, i);
    }
  }
  return expr;
}

function convertPythonTernary(expr: string, convertSub: (s: string) => string): string {
  // Scan top-level (outside strings/parens/brackets/braces) for `<thenExpr> if <cond> else <elseExpr>`
  let paren = 0;
  let bracket = 0;
  let brace = 0;
  let inStr: string | null = null;
  let ifIdx = -1;
  let elseIdx = -1;

  for (let i = 0; i < expr.length; i++) {
    const c = expr[i];
    if (inStr) {
      if (c === inStr && expr[i - 1] !== '\\') inStr = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      inStr = c;
      continue;
    }
    if (c === '(') paren++;
    else if (c === ')') paren = Math.max(0, paren - 1);
    else if (c === '[') bracket++;
    else if (c === ']') bracket = Math.max(0, bracket - 1);
    else if (c === '{') brace++;
    else if (c === '}') brace = Math.max(0, brace - 1);

    if (paren === 0 && bracket === 0 && brace === 0) {
      if (ifIdx === -1 && /^\s+if\s+/.test(expr.slice(i))) {
        ifIdx = i;
      } else if (ifIdx !== -1 && elseIdx === -1 && /^\s+else\s+/.test(expr.slice(i))) {
        elseIdx = i;
        break;
      }
    }
  }

  if (ifIdx === -1 || elseIdx === -1) return expr;

  const thenPart = expr.slice(0, ifIdx).trim();
  const condMatch = expr.slice(ifIdx).match(/^\s+if\s+([\s\S]+)$/);
  const condAndElse = expr.slice(ifIdx, elseIdx).replace(/^\s+if\s+/, '').trim();
  const elsePart = expr.slice(elseIdx).replace(/^\s+else\s+/, '').trim();
  if (!condMatch || !thenPart || !condAndElse || !elsePart) return expr;

  return `(${convertSub(condAndElse)} ? ${convertSub(thenPart)} : ${convertSub(elsePart)})`;
}

function convertPythonExpr(expr: string): string {
  const withTernary = convertPythonTernary(expr, convertPythonExpr);
  const withFStrings = convertPythonFStrings(withTernary, convertPythonExpr);
  const withBuiltins = replaceMathBuiltins(
    withFStrings
      .replace(/\bfloat\(\s*["']-inf["']\s*\)/g, '-Infinity')
      .replace(/\bfloat\(\s*["']inf["']\s*\)/g, 'Infinity')
      .replace(/\bTrue\b/g, 'true')
      .replace(/\bFalse\b/g, 'false')
      .replace(/\bNone\b/g, 'null')
      .replace(/\band\b/g, '&&')
      .replace(/\bor\b/g, '||')
      .replace(/\bnot\s+in\b/g, '/*notin*/')
      .replace(/\bnot\b/g, '!')
      .replace(/\blen\(([^)]+)\)/g, '($1).length')
      .replace(/\bset\(\)/g, 'new Set()')
      .replace(/\bdict\(\)/g, '{}')
      .replace(/\blist\(([^)]*)\)/g, (_m, arg: string) =>
        arg.trim() ? `Array.from(${arg})` : '[]'
      )
      .replace(/\.append\(/g, '.push(')
      .replace(/\bprint\(/g, 'log(')
  );

  return withBuiltins
    // Python slicing: arr[a:b], arr[a:], arr[:b], arr[:], arr[::-1]
    .replace(
      /([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)\[([^\]:]*):([^\]:]*)(?::([^\]]*))?\]/g,
      (_m, target: string, start: string, end: string, step?: string) => {
        const s = start.trim();
        const e = end.trim();
        const st = step?.trim();
        if (st === '-1' && !s && !e) return `[...${target}].reverse()`;
        if (!s && !e) return `${target}.slice()`;
        if (s && !e) return `${target}.slice(${s})`;
        if (!s && e) return `${target}.slice(0, ${e})`;
        return `${target}.slice(${s}, ${e})`;
      }
    )
    // Negative literal indexing `arr[-1]` -> `arr.at(-1)`
    .replace(/([A-Za-z_]\w*)\[(-\d+)\]/g, '$1.at($2)')
    .replace(/([A-Za-z0-9_.)]+)\s*\/\/\s*([A-Za-z0-9_.(]+)/g, 'Math.floor(($1)/($2))')
    .replace(/==/g, '===')
    .replace(/!=/g, '!==');
}

function stripPythonDocstringsLineAligned(source: string): string[] {
  const lines = source.split(/\r?\n/);
  const out: string[] = [];
  let docQuote: '"""' | "'''" | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (docQuote) {
      out.push('');
      if (trimmed.includes(docQuote)) docQuote = null;
      continue;
    }
    if (trimmed.startsWith('"""') || trimmed.startsWith("'''")) {
      const q = trimmed.startsWith('"""') ? '"""' : "'''";
      const rest = trimmed.slice(3);
      out.push('');
      if (!rest.includes(q)) docQuote = q;
      continue;
    }
    out.push(line);
  }
  return out;
}

export const pythonAdapter: LanguageAdapter = {
  id: 'py',
  label: 'Python',
  syntaxLang: 'py',
  exampleCode: `def maxValue(arr):
  best = arr[0]
  for i in range(1, len(arr)):
    if arr[i] > best:
      best = arr[i]
  return best

ans = maxValue(input.arr)
print("Max =", ans)`,
  validateSyntax: (source) => {
    const docCleaned = stripPythonDocstringsLineAligned(source).join('\n');
    const delimErr = validateDelimitersAndQuotes(docCleaned, '#');
    if (delimErr) return delimErr;

    const lines = docCleaned.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const stripped = stripLineComment(lines[i], '#').trim();
      if (!stripped) continue;
      if (
        /^(?:def|if|elif|else|for|while)\b/.test(stripped) &&
        !stripped.endsWith(':') &&
        !stripped.endsWith('\\')
      ) {
        return `Syntax error on line ${i + 1}: expected ':' at end of Python block header`;
      }
    }
    return null;
  },
  transpileToJs: (source) => {
    const lines = stripPythonDocstringsLineAligned(source);
    const out: string[] = [];
    const indentStack: number[] = [0];

    const appendClosuresToPreviousLine = (count: number) => {
      if (count <= 0) return;
      const braces = '}'.repeat(count);
      for (let k = out.length - 1; k >= 0; k--) {
        if (!out[k].trimStart().startsWith('//')) {
          out[k] = out[k] ? `${out[k]} ${braces}` : braces;
          return;
        }
      }
    };

    for (let i = 0; i < lines.length; i++) {
      const raw = stripLineComment(lines[i], '#');
      const trimmed = raw.trim();

      if (!trimmed) {
        out.push('');
        continue;
      }

      if (/^(?:import|from)\s+/.test(trimmed)) {
        out.push(`// ${trimmed}`);
        continue;
      }

      const indent = raw.length - raw.trimStart().length;
      let closures = 0;
      while (indentStack.length > 1 && indent < indentStack[indentStack.length - 1]) {
        indentStack.pop();
        closures += 1;
      }
      appendClosuresToPreviousLine(closures);

      const defMatch = trimmed.match(
        /^def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*(?:->\s*[^:]+)?\s*:\s*$/
      );
      if (defMatch) {
        const [, name, paramsRaw] = defMatch;
        const cleanParams = splitTopLevelCommaList(paramsRaw)
          .map((p) => p.replace(/:\s*[^=]+/, '').trim())
          .filter(Boolean)
          .join(', ');
        out.push(`function ${name}(${cleanParams}) {`);
        indentStack.push(indent + 1);
        continue;
      }

      if (/^if\s+__name__\s*==\s*["']__main__["']\s*:\s*$/.test(trimmed)) {
        out.push('if (true) {');
        indentStack.push(indent + 1);
        continue;
      }

      const ifMatch = trimmed.match(/^if\s+(.+):\s*$/);
      if (ifMatch) {
        out.push(`if (${convertPythonExpr(ifMatch[1])}) {`);
        indentStack.push(indent + 1);
        continue;
      }

      const elifMatch = trimmed.match(/^elif\s+(.+):\s*$/);
      if (elifMatch) {
        out.push(`else if (${convertPythonExpr(elifMatch[1])}) {`);
        indentStack.push(indent + 1);
        continue;
      }

      if (/^else\s*:\s*$/.test(trimmed)) {
        out.push('else {');
        indentStack.push(indent + 1);
        continue;
      }

      // `for i, val in enumerate(arr):`
      const enumMatch = trimmed.match(
        /^for\s+([A-Za-z_]\w*)\s*,\s*([A-Za-z_]\w*)\s+in\s+enumerate\((.+)\)\s*:\s*$/
      );
      if (enumMatch) {
        const [, idxVar, valVar, arrExpr] = enumMatch;
        out.push(
          `for (let [${idxVar}, ${valVar}] of Array.from(${convertPythonExpr(arrExpr)}).entries()) {`
        );
        indentStack.push(indent + 1);
        continue;
      }

      // `for i in range(start, stop, step):`
      const forRangeMatch = trimmed.match(/^for\s+([A-Za-z_]\w*)\s+in\s+range\((.+)\)\s*:\s*$/);
      if (forRangeMatch) {
        const [, v, rangeArgs] = forRangeMatch;
        const parts = splitTopLevelCommaList(rangeArgs).map((s) => convertPythonExpr(s));
        const start = parts.length > 1 ? parts[0] : '0';
        const end = parts.length > 1 ? parts[1] : parts[0];
        const step = parts.length > 2 ? parts[2] : '1';
        const isNegStep = step.startsWith('-');
        const cmp = isNegStep ? '>' : '<';
        const inc = step === '1' ? `${v}++` : step === '-1' ? `${v}--` : `${v} += (${step})`;
        out.push(`for (let ${v} = ${start}; ${v} ${cmp} ${end}; ${inc}) {`);
        indentStack.push(indent + 1);
        continue;
      }

      // `for x in iterable:`
      const forEachMatch = trimmed.match(/^for\s+([A-Za-z_]\w*)\s+in\s+(.+)\s*:\s*$/);
      if (forEachMatch) {
        const [, v, iterExpr] = forEachMatch;
        const sliceOffsetMatch = iterExpr
          .trim()
          .match(/^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*\[([^:\]]+):[^\]]*\]$/);
        const offsetExpr = sliceOffsetMatch
          ? `Number(${convertPythonExpr(sliceOffsetMatch[1].trim())}) || 0`
          : '0';
        out.push(
          `for (let [__ptr_${v}, ${v}] of Array.from(${convertPythonExpr(iterExpr)}).map((__v, __k) => [__k + (${offsetExpr}), __v])) {`
        );
        indentStack.push(indent + 1);
        continue;
      }

      const whileMatch = trimmed.match(/^while\s+(.+):\s*$/);
      if (whileMatch) {
        out.push(`while (${convertPythonExpr(whileMatch[1])}) {`);
        indentStack.push(indent + 1);
        continue;
      }

      // Tuple return: `return a, b` -> `return [a, b];`
      const retTupleMatch = trimmed.match(/^return\s+(.+)$/);
      if (retTupleMatch) {
        const retParts = splitTopLevelCommaList(retTupleMatch[1]);
        if (retParts.length > 1) {
          out.push(`return [${retParts.map(convertPythonExpr).join(', ')}];`);
          continue;
        }
      }

      // Tuple unpacking assignment: `a, b = b, a` or `left, right = 0, len(s) - 1`
      const tupleAssignMatch = trimmed.match(/^([A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)+)\s*=\s*(.+)$/);
      if (tupleAssignMatch) {
        const lhsVars = tupleAssignMatch[1].split(',').map((v) => v.trim());
        const rhsParts = splitTopLevelCommaList(tupleAssignMatch[2]).map(convertPythonExpr);
        out.push(
          `var [${lhsVars.join(', ')}] = ${rhsParts.length > 1 ? `[${rhsParts.join(', ')}]` : rhsParts[0]};`
        );
        continue;
      }

      const assignMatch = trimmed.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
      if (assignMatch && !trimmed.startsWith('return')) {
        const [, lhs, rhs] = assignMatch;
        out.push(`var ${lhs} = ${convertPythonExpr(rhs)};`);
        continue;
      }

      out.push(`${convertPythonExpr(trimmed)};`);
    }

    if (indentStack.length > 1) {
      appendClosuresToPreviousLine(indentStack.length - 1);
    }

    return out.join('\n');
  },
};
