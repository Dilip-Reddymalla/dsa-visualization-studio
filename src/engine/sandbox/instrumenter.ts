import {
  countDelimitersOutsideStrings,
  splitTopLevelCommaList,
  stripCBlockCommentsLineAligned,
  stripLineComment,
} from './utils/lexerUtils';

function rewriteReturnExpr(
  raw: string,
  lineNo: number,
  trimmed: string,
  probeExpr: string
): string | null {
  const retMatch = raw.match(/^(\s*)return(?:\s+(.*?))?(?:;\s*(\}+)\s*|;\s*|\s*)$/);
  if (!retMatch) return null;
  const [, indent, rawExpr, trailingBraces = ''] = retMatch;
  const expr = rawExpr?.replace(/\}\s*$/, '').replace(/;\s*$/, '').trim();
  const extraBraceMatch = rawExpr?.match(/;\s*(\}+)\s*$/);
  const closingBraces = trailingBraces || (extraBraceMatch ? extraBraceMatch[1] : '');

  if (expr) {
    return `${indent}__step(${lineNo}, ${JSON.stringify(trimmed)}, ${probeExpr}); __retVal = (${expr}); return __retVal; ${closingBraces}`;
  }
  return `${indent}__step(${lineNo}, ${JSON.stringify(trimmed)}, ${probeExpr}); __retVal = undefined; return; ${closingBraces}`;
}

/**
 * Instruments normalized JavaScript so function entries, returns, loops,
 * and statements emit deterministic trace snapshots with scope-aware variables.
 */
export function instrumentCustomCode(source: string): string {
  const cleaned = stripCBlockCommentsLineAligned(source);
  const lines = cleaned.split(/\r?\n/);
  const finalLines: string[] = [];
  const fnDepthStack: number[] = [];
  const scopeVarsStack: Array<{ depth: number; vars: string[] }> = [];
  let braceDepth = 0;
  let parenDepth = 0;
  let bracketDepth = 0;

  const getAllActiveVars = (): string[] => {
    const seen = new Set<string>();
    for (const s of scopeVarsStack) {
      for (const v of s.vars) seen.add(v);
    }
    return Array.from(seen);
  };

  const buildVarsProbe = (): string => {
    const vars = getAllActiveVars();
    if (vars.length === 0) return '{}';
    const pairs = vars.map(
      (v) =>
        `${JSON.stringify(v)}: (() => { try { return ${v}; } catch { return undefined; } })()`
    );
    return `{ ${pairs.join(', ')} }`;
  };

  for (let idx = 0; idx < lines.length; idx++) {
    const lineNo = idx + 1;
    const raw = stripLineComment(lines[idx], '//');
    const trimmed = raw.trim();

    const wasInsideMultiLineExpr = parenDepth > 0 || bracketDepth > 0;
    const deltas = countDelimitersOutsideStrings(raw);

    // If inside an ongoing multi-line `(...)` or `[...]`, never inject statements/semicolons mid-expression
    if (wasInsideMultiLineExpr) {
      parenDepth = Math.max(0, parenDepth + deltas.paren);
      bracketDepth = Math.max(0, bracketDepth + deltas.bracket);
      braceDepth = Math.max(0, braceDepth + deltas.brace);
      finalLines.push(raw);
      continue;
    }

    const fnMatch = raw.match(
      /^(\s*function\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*\{)(.*)$/
    );

    if (fnMatch) {
      const [, prefix, fnName, paramsRaw, rest] = fnMatch;
      const paramNames = splitTopLevelCommaList(paramsRaw)
        .map((p) => p.split(/[=:]/)[0].trim())
        .filter(Boolean);
      const argsObj = `{${paramNames.map((p) => `${JSON.stringify(p)}: ${p}`).join(', ')}}`;
      const enterCode = `const __nid = __enter(${JSON.stringify(fnName)}, ${argsObj}, ${lineNo}); let __retVal = undefined; try {`;
      finalLines.push(`${prefix} ${enterCode} ${rest}`);
      braceDepth += deltas.brace;
      parenDepth = Math.max(0, parenDepth + deltas.paren);
      bracketDepth = Math.max(0, bracketDepth + deltas.bracket);
      fnDepthStack.push(braceDepth);
      scopeVarsStack.push({ depth: braceDepth, vars: [...paramNames] });
      continue;
    }

    const prevBraceDepth = braceDepth;
    const nextBraceDepth = prevBraceDepth + deltas.brace;
    parenDepth = Math.max(0, parenDepth + deltas.paren);
    bracketDepth = Math.max(0, bracketDepth + deltas.bracket);

    while (
      scopeVarsStack.length > 0 &&
      nextBraceDepth < scopeVarsStack[scopeVarsStack.length - 1].depth
    ) {
      scopeVarsStack.pop();
    }

    // Function body exit
    if (
      fnDepthStack.length > 0 &&
      nextBraceDepth < fnDepthStack[fnDepthStack.length - 1]
    ) {
      fnDepthStack.pop();
      const withoutTrailingBrace = raw.replace(/\}\s*$/, '');
      const probe = buildVarsProbe();
      const retInline = rewriteReturnExpr(
        withoutTrailingBrace.trim(),
        lineNo,
        trimmed,
        probe
      );

      if (retInline) {
        finalLines.push(`${retInline} } finally { __exit(__nid, __retVal, ${lineNo}); } }`);
      } else {
        finalLines.push(
          `${withoutTrailingBrace} __retVal = undefined; } finally { __exit(__nid, __retVal, ${lineNo}); } }`
        );
      }
      braceDepth = nextBraceDepth;
      continue;
    }

    braceDepth = nextBraceDepth;

    if (
      !trimmed ||
      trimmed === '{' ||
      trimmed === '}' ||
      trimmed === '};' ||
      trimmed.startsWith('else') ||
      trimmed.startsWith('}')
    ) {
      finalLines.push(raw);
      continue;
    }

    // If this line OPENS a multi-line `(...)` or `[...]`, emit step BEFORE it and don't append trailing `;`
    if (parenDepth > 0 || bracketDepth > 0) {
      finalLines.push(`__step(${lineNo}, ${JSON.stringify(trimmed)}, ${buildVarsProbe()}); ${raw}`);
      continue;
    }

    const probeBefore = buildVarsProbe();

    // `for (let i = ...)` or `for (let [__ptr_x, x] of ...)`
    const forLetMatch = trimmed.match(
      /^for\s*\(\s*(?:let|var|const)\s+(?:\[([^\]]+)\]|([A-Za-z_]\w*)\b)/
    );
    if (forLetMatch) {
      const names = forLetMatch[1]
        ? forLetMatch[1]
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [forLetMatch[2]];
      scopeVarsStack.push({ depth: braceDepth, vars: names });
      const loopVarsProbe = buildVarsProbe();
      const transformed = raw.replace(
        /\{/,
        `{ __guard(); __step(${lineNo}, ${JSON.stringify(trimmed)}, ${loopVarsProbe}); `
      );
      finalLines.push(
        `__step(${lineNo}, ${JSON.stringify(trimmed)}, ${probeBefore}); ${transformed}`
      );
      continue;
    }

    // `return ...` inside function
    if (fnDepthStack.length > 0) {
      const retRewritten = rewriteReturnExpr(raw, lineNo, trimmed, probeBefore);
      if (retRewritten) {
        finalLines.push(retRewritten);
        continue;
      }
    }

    // Inline `if (...) return ...;`
    const inlineRetMatch = raw.match(
      /^(\s*if\s*\((.+)\)\s*)return(?:\s+(.*?))?;?\s*$/
    );
    if (inlineRetMatch && fnDepthStack.length > 0) {
      const [, ifHead, , expr] = inlineRetMatch;
      const retBody =
        expr && expr.trim()
          ? `{ __retVal = (${expr.trim()}); return __retVal; }`
          : `{ __retVal = undefined; return; }`;
      finalLines.push(
        `__step(${lineNo}, ${JSON.stringify(trimmed)}, ${probeBefore}); ${ifHead}${retBody}`
      );
      continue;
    }

    // Register `let/const/var x = ...` (single or destructured `[a, b]` or comma `a = 0, b = 1`)
    const declMatch = trimmed.match(/^(?:let|const|var)\s+(.+?)(?:;|$)/);
    if (declMatch) {
      const newNames: string[] = [];
      const destruct = declMatch[1].match(/^\[([^\]]+)\]/);
      if (destruct) {
        for (const n of destruct[1].split(',')) {
          const id = n.trim();
          if (/^[A-Za-z_]\w*$/.test(id)) newNames.push(id);
        }
      } else {
        for (const seg of splitTopLevelCommaList(declMatch[1])) {
          const id = seg.split('=')[0].trim();
          if (/^[A-Za-z_]\w*$/.test(id)) newNames.push(id);
        }
      }
      if (newNames.length > 0) {
        if (scopeVarsStack.length === 0) {
          scopeVarsStack.push({ depth: braceDepth, vars: newNames });
        } else {
          scopeVarsStack[scopeVarsStack.length - 1].vars.push(...newNames);
        }
      }
    }

    let transformed = raw;
    if (/^\s*(for|while)\s*\(.*\)\s*\{/.test(trimmed)) {
      transformed = raw.replace(/\{/, '{ __guard(); ');
    }
    const probeAfter = declMatch ? buildVarsProbe() : probeBefore;
    if (declMatch) {
      finalLines.push(
        `${transformed}; __step(${lineNo}, ${JSON.stringify(trimmed)}, ${probeAfter});`
      );
    } else {
      finalLines.push(
        `__step(${lineNo}, ${JSON.stringify(trimmed)}, ${probeBefore}); ${transformed}`
      );
    }
  }

  return finalLines.join('\n');
}
