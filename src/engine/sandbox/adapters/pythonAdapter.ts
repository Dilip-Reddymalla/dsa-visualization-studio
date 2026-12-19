import { sanitizeStrictIdentifiers } from '../jsSyntax';
import type { LanguageAdapter } from '../types';
import {
  countDelimitersOutsideStrings,
  splitTopLevelCommaList,
  stripLineComment,
  validateDelimitersAndQuotes,
} from '../utils/lexerUtils';
import { compilePyExpr, compilePyTargetWrite } from './pyExpr';

const PY_STRICT_WORDS = new Set([
  'package',
  'interface',
  'implements',
  'private',
  'protected',
  'public',
  'static',
  'yield',
]);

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

/**
 * Folds explicit trailing `\` line continuations and multi-line `(...)` / `[...]` / `{...}`
 * Python expressions onto their starting line with empty placeholders to preserve 1:1 line numbers.
 */
function foldPythonContinuations(lines: string[]): string[] {
  const out = [...lines];
  let i = 0;

  while (i < out.length) {
    const stripped = stripLineComment(out[i], '#');
    const trimmed = stripped.trim();
    if (!trimmed) {
      i++;
      continue;
    }

    let combined = stripped;
    let j = i;
    let deltas = countDelimitersOutsideStrings(combined.replace(/['"][^'"]*['"]/g, '""'), '#');
    let depth = deltas.paren + deltas.bracket + deltas.brace;

    while (
      (combined.trimEnd().endsWith('\\') || depth > 0) &&
      j + 1 < out.length
    ) {
      if (combined.trimEnd().endsWith('\\')) {
        combined = combined.trimEnd().slice(0, -1);
      }
      j++;
      const nextRaw = stripLineComment(out[j], '#');
      const nextTrim = nextRaw.trim();
      combined += nextTrim ? ' ' + nextTrim : '';
      out[j] = '';
      deltas = countDelimitersOutsideStrings(nextRaw, '#');
      depth += deltas.paren + deltas.bracket + deltas.brace;
    }

    out[i] = combined;
    i = j + 1;
  }

  return out;
}

function splitTopLevelAssign(stmt: string): { lhs: string; op: string; rhs: string } | null {
  let paren = 0;
  let bracket = 0;
  let brace = 0;
  let inStr: string | null = null;

  for (let i = 0; i < stmt.length; i++) {
    const ch = stmt[i];
    if (inStr) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inStr = ch;
      continue;
    }
    if (ch === '(') paren++;
    else if (ch === ')') paren = Math.max(0, paren - 1);
    else if (ch === '[') bracket++;
    else if (ch === ']') bracket = Math.max(0, bracket - 1);
    else if (ch === '{') brace++;
    else if (ch === '}') brace = Math.max(0, brace - 1);

    if (paren !== 0 || bracket !== 0 || brace !== 0) continue;

    for (const op of ['//=', '**=', '<<=', '>>=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=']) {
      if (stmt.startsWith(op, i)) {
        return {
          lhs: stmt.slice(0, i).trim(),
          op,
          rhs: stmt.slice(i + op.length).trim(),
        };
      }
    }

    if (
      ch === '=' &&
      stmt[i + 1] !== '=' &&
      stmt[i - 1] !== '!' &&
      stmt[i - 1] !== '<' &&
      stmt[i - 1] !== '>' &&
      stmt[i - 1] !== ':'
    ) {
      return {
        lhs: stmt.slice(0, i).trim(),
        op: '=',
        rhs: stmt.slice(i + 1).trim(),
      };
    }
  }
  return null;
}

function splitTopLevelPlainComma(text: string): string[] {
  const parts: string[] = [];
  let cur = '';
  let paren = 0;
  let bracket = 0;
  let brace = 0;
  let inStr: string | null = null;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      cur += ch;
      if (ch === '\\' && i + 1 < text.length) {
        cur += text[i + 1];
        i++;
        continue;
      }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inStr = ch;
      cur += ch;
      continue;
    }
    if (ch === '(') paren++;
    else if (ch === ')') paren = Math.max(0, paren - 1);
    else if (ch === '[') bracket++;
    else if (ch === ']') bracket = Math.max(0, bracket - 1);
    else if (ch === '{') brace++;
    else if (ch === '}') brace = Math.max(0, brace - 1);

    if (ch === ',' && paren === 0 && bracket === 0 && brace === 0) {
      parts.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function stripParamAnnotationAndCompileDefault(
  param: string,
  lineNo: number,
  classCtx: boolean
): string {
  // Split default `name: Type = val` at top-level `=`
  let paren = 0;
  let bracket = 0;
  let brace = 0;
  let inStr: string | null = null;
  let eqIdx = -1;
  let colonIdx = -1;

  for (let i = 0; i < param.length; i++) {
    const c = param[i];
    if (inStr) {
      if (c === '\\') {
        i++;
        continue;
      }
      if (c === inStr) inStr = null;
      continue;
    }
    if (c === '"' || c === "'") inStr = c;
    else if (c === '(') paren++;
    else if (c === ')') paren = Math.max(0, paren - 1);
    else if (c === '[') bracket++;
    else if (c === ']') bracket = Math.max(0, bracket - 1);
    else if (c === '{') brace++;
    else if (c === '}') brace = Math.max(0, brace - 1);
    else if (c === ':' && paren === 0 && bracket === 0 && brace === 0 && colonIdx === -1 && eqIdx === -1) {
      colonIdx = i;
    } else if (c === '=' && paren === 0 && bracket === 0 && brace === 0 && eqIdx === -1) {
      eqIdx = i;
      break;
    }
  }

  const name = (colonIdx !== -1 ? param.slice(0, colonIdx) : eqIdx !== -1 ? param.slice(0, eqIdx) : param).trim();
  if (eqIdx === -1) return name;
  const defExpr = compilePyExpr(param.slice(eqIdx + 1).trim(), lineNo, classCtx);
  return `${name} = ${defExpr}`;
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

    const folded = foldPythonContinuations(docCleaned.split(/\r?\n/));
    for (let i = 0; i < folded.length; i++) {
      const stripped = stripLineComment(folded[i], '#').trim();
      if (!stripped) continue;
      if (
        /^(?:def|class|if|elif|else|for|while|try|except|finally|with)\b/.test(stripped) &&
        !stripped.endsWith(':')
      ) {
        return `Syntax error on line ${i + 1}: expected ':' at end of Python block header`;
      }
    }
    return null;
  },
  transpileToJs: (source) => {
    const docLines = stripPythonDocstringsLineAligned(source);
    const lines = foldPythonContinuations(docLines);
    const out: string[] = [];

    interface BlockFrame {
      indent: number;
      isSolutionFlatten: boolean;
      isClassBody: boolean;
    }
    const blockStack: BlockFrame[] = [{ indent: 0, isSolutionFlatten: false, isClassBody: false }];
    const varScopeStack: Set<string>[] = [new Set()];
    const knownClasses = new Set<string>();
    const pyExpr = (e: string, ln: number, cCtx: boolean) =>
      compilePyExpr(e, ln, cCtx, knownClasses);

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

    const currentScope = () => varScopeStack[varScopeStack.length - 1];
    const inRealClass = () =>
      blockStack.some((b) => b.isClassBody && !b.isSolutionFlatten);
    const inFlattenSolution = () =>
      blockStack.some((b) => b.isSolutionFlatten);

    const pushOut = (codeLine: string) => {
      out.push(inFlattenSolution() ? codeLine.replace(/\bself\./g, '') : codeLine);
    };

    for (let i = 0; i < lines.length; i++) {
      const lineNo = i + 1;
      const raw = stripLineComment(lines[i], '#');
      const trimmed = raw.trim();

      if (!trimmed) {
        pushOut('');
        continue;
      }

      if (trimmed === 'pass') {
        pushOut('/* pass */ ;');
        continue;
      }

      if (trimmed.startsWith('import ') || trimmed.startsWith('from ')) {
        const importMod = trimmed.match(/^import\s+collections\b/);
        if (importMod) {
          pushOut('var collections = __py;');
        } else {
          pushOut(`// ${trimmed}`);
        }
        continue;
      }

      const indent = raw.length - raw.trimStart().length;
      let realClosures = 0;
      while (blockStack.length > 1 && indent < blockStack[blockStack.length - 1].indent) {
        const popped = blockStack.pop()!;
        varScopeStack.pop();
        if (!popped.isSolutionFlatten) {
          realClosures += 1;
        }
      }
      appendClosuresToPreviousLine(realClosures);

      const classCtx = inRealClass();

      // `class Solution:` or `class Node:`
      const classMatch = trimmed.match(/^class\s+([A-Za-z_]\w*)(?:\([^)]*\))?\s*:\s*$/);
      if (classMatch) {
        const className = classMatch[1];
        if (className === 'Solution') {
          pushOut(`// class ${className}:`);
          blockStack.push({ indent: indent + 1, isSolutionFlatten: true, isClassBody: true });
          varScopeStack.push(new Set());
        } else {
          knownClasses.add(className);
          pushOut(`class ${className} {`);
          blockStack.push({ indent: indent + 1, isSolutionFlatten: false, isClassBody: true });
          varScopeStack.push(new Set());
        }
        continue;
      }

      // Function or method definition
      const defMatch = trimmed.match(
        /^def\s+([A-Za-z_]\w*)\s*\((.*)\)\s*(?:->\s*[^:]+)?\s*:\s*$/
      );
      if (defMatch) {
        const [, name, paramsRaw] = defMatch;
        const parentFrame = blockStack[blockStack.length - 1];
        const isDirectClassMethod = parentFrame.isClassBody;
        const rawParams = splitTopLevelCommaList(paramsRaw);
        const filteredParams =
          (isDirectClassMethod && rawParams[0]?.trim().startsWith('self'))
            ? rawParams.slice(1)
            : rawParams;
        const cleanParams = filteredParams
          .map((p) => stripParamAnnotationAndCompileDefault(p, lineNo, classCtx))
          .filter(Boolean);

        const paramNames = cleanParams.map((p) => p.split('=')[0].trim());
        if (isDirectClassMethod && !parentFrame.isSolutionFlatten) {
          const jsName = name === '__init__' ? 'constructor' : name;
          pushOut(`${jsName}(${cleanParams.join(', ')}) {`);
        } else {
          pushOut(`function ${name}(${cleanParams.join(', ')}) {`);
        }
        blockStack.push({ indent: indent + 1, isSolutionFlatten: false, isClassBody: false });
        varScopeStack.push(new Set(paramNames));
        continue;
      }

      if (/^if\s+__name__\s*==\s*["']__main__["']\s*:\s*$/.test(trimmed)) {
        pushOut('if (true) {');
        blockStack.push({ indent: indent + 1, isSolutionFlatten: false, isClassBody: false });
        varScopeStack.push(new Set());
        continue;
      }

      const ifMatch = trimmed.match(/^if\s+(.+):\s*$/);
      if (ifMatch) {
        const cond = compilePyExpr(ifMatch[1], lineNo, classCtx);
        pushOut(`if (__py.isTruthy(${cond})) {`);
        blockStack.push({ indent: indent + 1, isSolutionFlatten: false, isClassBody: false });
        varScopeStack.push(new Set());
        continue;
      }

      const elifMatch = trimmed.match(/^elif\s+(.+):\s*$/);
      if (elifMatch) {
        const cond = compilePyExpr(elifMatch[1], lineNo, classCtx);
        pushOut(`else if (__py.isTruthy(${cond})) {`);
        blockStack.push({ indent: indent + 1, isSolutionFlatten: false, isClassBody: false });
        varScopeStack.push(new Set());
        continue;
      }

      if (/^else\s*:\s*$/.test(trimmed)) {
        pushOut('else {');
        blockStack.push({ indent: indent + 1, isSolutionFlatten: false, isClassBody: false });
        varScopeStack.push(new Set());
        continue;
      }

      // `for i in range(...)` (fast native numeric loop so pointers/frames trace cleanly)
      const forRangeMatch = trimmed.match(/^for\s+([A-Za-z_]\w*)\s+in\s+range\((.+)\)\s*:\s*$/);
      if (forRangeMatch) {
        const [, v, rangeArgs] = forRangeMatch;
        const parts = splitTopLevelCommaList(rangeArgs).map((s) =>
          compilePyExpr(s, lineNo, classCtx)
        );
        const start = parts.length > 1 ? parts[0] : '0';
        const end = parts.length > 1 ? parts[1] : parts[0];
        const step = parts.length > 2 ? parts[2] : '1';
        const isNegStep = step.startsWith('-') || /^\(-/.test(step);
        const cmp = isNegStep ? '>' : '<';
        const inc = step === '1' ? `${v}++` : step === '-1' ? `${v}--` : `${v} += (${step})`;
        pushOut(`for (let ${v} = ${start}; ${v} ${cmp} ${end}; ${inc}) {`);
        blockStack.push({ indent: indent + 1, isSolutionFlatten: false, isClassBody: false });
        varScopeStack.push(new Set([v]));
        continue;
      }

      // `for idx, val in enumerate(arr):`
      const enumMatch = trimmed.match(
        /^for\s+([A-Za-z_]\w*)\s*,\s*([A-Za-z_]\w*)\s+in\s+enumerate\((.+)\)\s*:\s*$/
      );
      if (enumMatch) {
        const [, idxVar, valVar, arrExpr] = enumMatch;
        const iterJs = compilePyExpr(arrExpr, lineNo, classCtx);
        pushOut(`for (let [${idxVar}, ${valVar}] of __py.enumerate(${iterJs})) {`);
        blockStack.push({ indent: indent + 1, isSolutionFlatten: false, isClassBody: false });
        varScopeStack.push(new Set([idxVar, valVar]));
        continue;
      }

      // Generic `for target in iterable:` (handles single var `__ptr_x` AND multi-var `k, v`)
      const forEachMatch = trimmed.match(/^for\s+(.+?)\s+in\s+(.+)\s*:\s*$/);
      if (forEachMatch) {
        const [, targetRaw, iterRaw] = forEachMatch;
        const iterJs = compilePyExpr(iterRaw, lineNo, classCtx);
        const targetNames = targetRaw
          .replace(/[()]/g, '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

        if (targetNames.length === 1) {
          const v = targetNames[0];
          const sliceOffsetMatch = iterRaw
            .trim()
            .match(/^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*\[([^:\]]+):[^\]]*\]$/);
          const offsetExpr = sliceOffsetMatch
            ? `Number(${compilePyExpr(sliceOffsetMatch[1].trim(), lineNo, classCtx)}) || 0`
            : '0';
          pushOut(
            `for (let [__ptr_${v}, ${v}] of __py.iterOf(${iterJs}).map((__v, __k) => [__k + (${offsetExpr}), __v])) {`
          );
        } else {
          pushOut(
            `for (let [${targetNames.join(', ')}] of __py.iterOf(${iterJs})) {`
          );
        }
        blockStack.push({ indent: indent + 1, isSolutionFlatten: false, isClassBody: false });
        varScopeStack.push(new Set(targetNames));
        continue;
      }

      const whileMatch = trimmed.match(/^while\s+(.+):\s*$/);
      if (whileMatch) {
        const cond = compilePyExpr(whileMatch[1], lineNo, classCtx);
        pushOut(`while (__py.isTruthy(${cond})) {`);
        blockStack.push({ indent: indent + 1, isSolutionFlatten: false, isClassBody: false });
        varScopeStack.push(new Set());
        continue;
      }

      // `return` statements
      if (trimmed === 'return') {
        pushOut('return;');
        continue;
      }
      if (trimmed.startsWith('return ')) {
        const retBody = trimmed.slice(7).trim();
        pushOut(`return ${compilePyExpr(retBody, lineNo, classCtx)};`);
        continue;
      }

      if (trimmed === 'break' || trimmed === 'continue') {
        pushOut(`${trimmed};`);
        continue;
      }

      // Assignments (`x = ...`, `a[j], a[j+1] = a[j+1], a[j]`, `x //= 2`, `self.val = val`)
      const assign = splitTopLevelAssign(trimmed);
      if (assign) {
        const { lhs, op, rhs } = assign;

        if (op === '=') {
          const lhsTargets = splitTopLevelPlainComma(lhs);
          const rhsItems = splitTopLevelPlainComma(rhs);

          // Single assignment target
          if (lhsTargets.length === 1) {
            const target = lhsTargets[0].replace(/^([A-Za-z_]\w*)\s*:\s*[^=]+$/, '$1').trim();
            const rhsJs =
              rhsItems.length > 1
                ? `[${rhsItems.map((r) => pyExpr(r, lineNo, classCtx)).join(', ')}]`
                : pyExpr(rhs, lineNo, classCtx);

            if (/^[A-Za-z_]\w*$/.test(target)) {
              const scope = currentScope();
              if (!scope.has(target)) {
                scope.add(target);
                pushOut(`var ${target} = ${rhsJs};`);
              } else {
                pushOut(`${target} = ${rhsJs};`);
              }
            } else {
              const mappedLhs = classCtx ? target.replace(/\bself\./g, 'this.') : target;
              const { writeCode } = compilePyTargetWrite(mappedLhs, rhsJs, lineNo, classCtx);
              pushOut(writeCode);
            }
            continue;
          }

          // Multi-target unpacking / swap (`a[j], a[j+1] = a[j+1], a[j]`, `a, b = b, a`)
          const rhsTuple =
            rhsItems.length > 1
              ? `[${rhsItems.map((r) => compilePyExpr(r, lineNo, classCtx)).join(', ')}]`
              : `Array.from(${compilePyExpr(rhs, lineNo, classCtx)})`;
          const decls: string[] = [];
          const writes: string[] = [];
          const scope = currentScope();

          lhsTargets.forEach((rawTgt, idx) => {
            const tgt = classCtx ? rawTgt.replace(/\bself\./g, 'this.') : rawTgt;
            const { declName, writeCode } = compilePyTargetWrite(
              tgt,
              `__tp[${idx}]`,
              lineNo,
              classCtx
            );
            if (declName && !scope.has(declName)) {
              scope.add(declName);
              decls.push(`var ${declName};`);
            }
            writes.push(writeCode);
          });

          pushOut(
            `${decls.join(' ')} { const __tp = ${rhsTuple}; ${writes.join(' ')} }`
          );
          continue;
        }

        // Augmented assignments (`+=`, `-=`, `//=`, `%=`, `*=`, etc.)
        const lhsTarget = classCtx ? lhs.replace(/\bself\./g, 'this.') : lhs;
        const rhsJs = compilePyExpr(rhs, lineNo, classCtx);
        if (op === '//=') {
          const curRead = compilePyExpr(lhs, lineNo, classCtx);
          const { writeCode } = compilePyTargetWrite(
            lhsTarget,
            `__py.floordiv(${curRead}, ${rhsJs})`,
            lineNo,
            classCtx
          );
          pushOut(writeCode);
        } else if (op === '%=') {
          const curRead = compilePyExpr(lhs, lineNo, classCtx);
          const { writeCode } = compilePyTargetWrite(
            lhsTarget,
            `__py.mod(${curRead}, ${rhsJs})`,
            lineNo,
            classCtx
          );
          pushOut(writeCode);
        } else if (op === '*=') {
          const curRead = compilePyExpr(lhs, lineNo, classCtx);
          const { writeCode } = compilePyTargetWrite(
            lhsTarget,
            `__py.mul(${curRead}, ${rhsJs})`,
            lineNo,
            classCtx
          );
          pushOut(writeCode);
        } else {
          // If subscript LHS (`cnt[c] += 1` or `a[-1] += 5`)
          if (lhsTarget.includes('[')) {
            const curRead = compilePyExpr(lhs, lineNo, classCtx);
            const binOp = op.slice(0, -1);
            const { writeCode } = compilePyTargetWrite(
              lhsTarget,
              `((${curRead}) ${binOp} (${rhsJs}))`,
              lineNo,
              classCtx
            );
            pushOut(writeCode);
          } else {
            pushOut(`${lhsTarget} ${op} (${rhsJs});`);
          }
        }
        continue;
      }

      // Standalone expression (`print(...)`, `arr.append(x)`, `collections.deque()`, etc.)
      const exprStmt = pyExpr(trimmed, lineNo, classCtx);
      pushOut(`${exprStmt};`);
    }

    let finalClosures = 0;
    while (blockStack.length > 1) {
      const popped = blockStack.pop()!;
      varScopeStack.pop();
      if (!popped.isSolutionFlatten) finalClosures += 1;
    }
    if (finalClosures > 0) {
      appendClosuresToPreviousLine(finalClosures);
    }

    let js = out.join('\n');
    if (inFlattenSolution()) {
      // Nothing left open
    }
    js = sanitizeStrictIdentifiers(js, PY_STRICT_WORDS);
    return js;
  },
};
