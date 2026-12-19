import type { Node } from 'acorn';
import { parseJsStrict } from './jsSyntax';

interface Patch {
  start: number;
  end: number;
  priority: number;
  text: string;
}

function extractPatternNames(pattern: unknown, out: string[]): void {
  if (!pattern || typeof pattern !== 'object') return;
  const p = pattern as Record<string, unknown>;
  switch (p.type) {
    case 'Identifier':
      if (typeof p.name === 'string') out.push(p.name);
      break;
    case 'ObjectPattern':
      for (const prop of (p.properties as unknown[]) ?? []) {
        const pr = prop as Record<string, unknown>;
        if (pr.type === 'RestElement') extractPatternNames(pr.argument, out);
        else extractPatternNames(pr.value, out);
      }
      break;
    case 'ArrayPattern':
      for (const elem of (p.elements as unknown[]) ?? []) {
        if (elem) extractPatternNames(elem, out);
      }
      break;
    case 'AssignmentPattern':
      extractPatternNames(p.left, out);
      break;
    case 'RestElement':
      extractPatternNames(p.argument, out);
      break;
  }
}

function compactSnippet(src: string, start: number, end: number): string {
  return src
    .slice(start, Math.min(end, start + 140))
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Instruments strict-mode JavaScript using Acorn AST offsets so:
 * - Every loop (including brace-less `while(true) x++;`, `for(;;);`, `do..while`, Allman `{`)
 *   executes `__guard()` and `__step(...)`.
 * - Every named function & class method (including one-liners and destructured/default params)
 *   records `__enter`, scope-aware live variables, `__retVal`, and `__exit` with 1:1 line numbers.
 */
export function instrumentCustomCode(source: string): string {
  const PREFIX = '"use strict";';
  const code = PREFIX + source;
  const ast = parseJsStrict(source);
  const patches: Patch[] = [];

  const scopeStack: string[][] = [];

  const getActiveVars = (): string[] => {
    const seen = new Set<string>();
    for (const frame of scopeStack) {
      for (const v of frame) seen.add(v);
    }
    return Array.from(seen);
  };

  const buildProbe = (): string => {
    const vars = getActiveVars();
    if (vars.length === 0) return '{}';
    const entries = vars.map(
      (v) => `${JSON.stringify(v)}:(()=>{try{return ${v};}catch{return undefined;}})()`
    );
    return `{${entries.join(',')}}`;
  };

  const emitPatch = (start: number, end: number, priority: number, text: string) => {
    patches.push({ start, end, priority, text });
  };

  const getLine = (node: unknown): number => {
    const n = node as { loc?: { start?: { line?: number } } };
    return n.loc?.start?.line ?? 1;
  };

  const getEndLine = (node: unknown): number => {
    const n = node as { loc?: { end?: { line?: number } } };
    return n.loc?.end?.line ?? 1;
  };

  interface FnContext {
    instrumented: boolean;
    isConstructor: boolean;
  }
  const fnStack: FnContext[] = [];

  const instrumentFunctionBody = (
    fnName: string,
    params: unknown[],
    bodyNode: Record<string, unknown>,
    startLine: number,
    isConstructor = false
  ) => {
    const paramNames: string[] = [];
    for (const p of params) extractPatternNames(p, paramNames);

    const bodyStart = bodyNode.start as number;
    const bodyEnd = bodyNode.end as number;
    const endLine = getEndLine(bodyNode);

    const argsObj = `{${paramNames
      .map((p) => `${JSON.stringify(p)}:${p}`)
      .join(',')}}`;

    emitPatch(
      bodyStart + 1,
      bodyStart + 1,
      10,
      ` const __nid = __enter(${JSON.stringify(fnName)}, ${argsObj}, ${startLine}); ${
        isConstructor ? '' : 'let __retVal = undefined; '
      }try { `
    );

    scopeStack.push(paramNames);
    fnStack.push({ instrumented: true, isConstructor });

    const stmts = (bodyNode.body as Record<string, unknown>[]) ?? [];
    for (const stmt of stmts) {
      visitStatement(stmt);
    }

    fnStack.pop();
    scopeStack.pop();

    emitPatch(
      bodyEnd - 1,
      bodyEnd - 1,
      90,
      ` } finally { __exit(__nid, ${isConstructor ? 'undefined' : '__retVal'}, ${endLine}); } `
    );
  };

  const visitNestedExpressionsForInnerFns = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    const n = node as Record<string, unknown>;
    if (
      n.type === 'FunctionExpression' ||
      n.type === 'ArrowFunctionExpression' ||
      n.type === 'FunctionDeclaration'
    ) {
      // Mark non-instrumented inner boundary so inner `return` doesn't write outer `__retVal`
      fnStack.push({ instrumented: false, isConstructor: false });
      scopeStack.push([]);
      const body = n.body as Record<string, unknown> | undefined;
      if (body?.type === 'BlockStatement') {
        for (const s of (body.body as Record<string, unknown>[]) ?? []) {
          visitStatement(s);
        }
      }
      scopeStack.pop();
      fnStack.pop();
      return;
    }

    for (const [key, val] of Object.entries(n)) {
      if (key === 'loc' || key === 'start' || key === 'end') continue;
      if (Array.isArray(val)) {
        for (const item of val) visitNestedExpressionsForInnerFns(item);
      } else if (val && typeof val === 'object' && 'type' in val) {
        visitNestedExpressionsForInnerFns(val);
      }
    }
  };

  const visitLoopBody = (
    body: Record<string, unknown>,
    headLine: number,
    headSnippet: string
  ) => {
    const loopProbe = buildProbe();
    const bStart = body.start as number;
    const bEnd = body.end as number;

    if (body.type === 'EmptyStatement') {
      emitPatch(
        bStart,
        bEnd,
        50,
        `{ __guard(); __step(${headLine}, ${JSON.stringify(headSnippet)}, ${loopProbe}); }`
      );
      return;
    }

    if (body.type === 'BlockStatement') {
      emitPatch(
        bStart + 1,
        bStart + 1,
        15,
        ` __guard(); __step(${headLine}, ${JSON.stringify(headSnippet)}, ${loopProbe}); `
      );
      scopeStack.push([]);
      for (const s of (body.body as Record<string, unknown>[]) ?? []) {
        visitStatement(s);
      }
      scopeStack.pop();
      return;
    }

    // Single-statement loop body without `{}` (e.g. `while (true) i++;`)
    emitPatch(
      bStart,
      bStart,
      15,
      `{ __guard(); __step(${headLine}, ${JSON.stringify(headSnippet)}, ${loopProbe}); `
    );
    scopeStack.push([]);
    visitStatement(body, true);
    scopeStack.pop();
    emitPatch(bEnd, bEnd, 85, ` }`);
  };

  const visitStatement = (
    stmt: Record<string, unknown> | null | undefined,
    insideWrappedSingle = false
  ) => {
    if (!stmt || typeof stmt.type !== 'string') return;
    const sStart = stmt.start as number;
    const sEnd = stmt.end as number;
    const line = getLine(stmt);
    const snippet = compactSnippet(code, sStart, sEnd);

    switch (stmt.type) {
      case 'EmptyStatement':
      case 'DebuggerStatement':
        return;

      case 'BlockStatement': {
        scopeStack.push([]);
        for (const s of (stmt.body as Record<string, unknown>[]) ?? []) {
          visitStatement(s);
        }
        scopeStack.pop();
        return;
      }

      case 'FunctionDeclaration': {
        const id = stmt.id as { name?: string } | null;
        const name = id?.name ?? 'anonymous';
        const body = stmt.body as Record<string, unknown>;
        if (body?.type === 'BlockStatement') {
          instrumentFunctionBody(
            name,
            (stmt.params as unknown[]) ?? [],
            body,
            line,
            false
          );
        }
        return;
      }

      case 'ClassDeclaration': {
        const classId = (stmt.id as { name?: string } | null)?.name ?? 'Class';
        const classBody = (stmt.body as { body?: Record<string, unknown>[] } | undefined)?.body ?? [];
        for (const member of classBody) {
          if (member.type === 'MethodDefinition') {
            const keyName =
              (member.key as { name?: string; value?: string } | undefined)?.name ??
              (member.key as { value?: string } | undefined)?.value ??
              'method';
            const fnExpr = member.value as Record<string, unknown> | undefined;
            const body = fnExpr?.body as Record<string, unknown> | undefined;
            if (body?.type === 'BlockStatement') {
              instrumentFunctionBody(
                `${classId}.${keyName}`,
                (fnExpr?.params as unknown[]) ?? [],
                body,
                getLine(member),
                member.kind === 'constructor'
              );
            }
          }
        }
        return;
      }

      case 'VariableDeclaration': {
        const newNames: string[] = [];
        for (const decl of (stmt.declarations as Record<string, unknown>[]) ?? []) {
          extractPatternNames(decl.id, newNames);
          visitNestedExpressionsForInnerFns(decl.init);
        }
        if (scopeStack.length === 0) {
          scopeStack.push([]);
        }
        scopeStack[scopeStack.length - 1].push(...newNames);
        const afterProbe = buildProbe();
        emitPatch(
          sEnd,
          sEnd,
          40,
          `; __step(${line}, ${JSON.stringify(snippet)}, ${afterProbe});`
        );
        return;
      }

      case 'ReturnStatement': {
        const currentFn = fnStack[fnStack.length - 1];
        const arg = stmt.argument as Record<string, unknown> | null;
        if (arg) visitNestedExpressionsForInnerFns(arg);

        if (!currentFn?.instrumented) {
          return;
        }

        const probe = buildProbe();
        const wrapOpen = insideWrappedSingle ? '' : '{ ';
        const wrapClose = insideWrappedSingle ? '' : ' }';
        if (currentFn.isConstructor) {
          if (arg) {
            emitPatch(sStart, sStart, 30, `${wrapOpen}__step(${line}, ${JSON.stringify(snippet)}, ${probe}); `);
            emitPatch(sEnd, sEnd, 35, `${wrapClose}`);
          } else {
            emitPatch(sStart, sEnd, 30, `${wrapOpen}__step(${line}, ${JSON.stringify(snippet)}, ${probe}); return;${wrapClose}`);
          }
          return;
        }
        if (arg) {
          const argStart = arg.start as number;
          const argEnd = arg.end as number;
          emitPatch(
            sStart,
            argStart,
            30,
            `${wrapOpen}__step(${line}, ${JSON.stringify(snippet)}, ${probe}); __retVal = (`
          );
          emitPatch(argEnd, sEnd, 35, `); return __retVal;${wrapClose}`);
        } else {
          emitPatch(
            sStart,
            sEnd,
            30,
            `${wrapOpen}__step(${line}, ${JSON.stringify(snippet)}, ${probe}); __retVal = undefined; return;${wrapClose}`
          );
        }
        return;
      }

      case 'IfStatement': {
        const test = stmt.test as Record<string, unknown>;
        const headSnippet = compactSnippet(code, sStart, (test.end as number) + 1);
        const probe = buildProbe();
        emitPatch(
          sStart,
          sStart,
          20,
          `__step(${line}, ${JSON.stringify(headSnippet)}, ${probe}); `
        );

        const cons = stmt.consequent as Record<string, unknown>;
        if (cons.type === 'BlockStatement') {
          visitStatement(cons);
        } else {
          const cStart = cons.start as number;
          const cEnd = cons.end as number;
          emitPatch(cStart, cStart, 18, '{ ');
          visitStatement(cons, true);
          emitPatch(cEnd, cEnd, 82, ' }');
        }

        const alt = stmt.alternate as Record<string, unknown> | null;
        if (alt) {
          if (alt.type === 'IfStatement' || alt.type === 'BlockStatement') {
            visitStatement(alt);
          } else {
            const aStart = alt.start as number;
            const aEnd = alt.end as number;
            emitPatch(aStart, aStart, 18, '{ ');
            visitStatement(alt, true);
            emitPatch(aEnd, aEnd, 82, ' }');
          }
        }
        return;
      }

      case 'WhileStatement':
      case 'DoWhileStatement': {
        const test = stmt.test as Record<string, unknown>;
        const headSnippet =
          stmt.type === 'WhileStatement'
            ? compactSnippet(code, sStart, (test.end as number) + 1)
            : 'do { ... }';
        emitPatch(
          sStart,
          sStart,
          20,
          `__step(${line}, ${JSON.stringify(headSnippet)}, ${buildProbe()}); `
        );
        visitLoopBody(stmt.body as Record<string, unknown>, line, headSnippet);
        return;
      }

      case 'ForStatement': {
        const init = stmt.init as Record<string, unknown> | null;
        const body = stmt.body as Record<string, unknown>;
        const headSnippet = compactSnippet(code, sStart, body.start as number);
        emitPatch(
          sStart,
          sStart,
          20,
          `__step(${line}, ${JSON.stringify(headSnippet)}, ${buildProbe()}); `
        );

        const loopVars: string[] = [];
        if (init?.type === 'VariableDeclaration') {
          for (const decl of (init.declarations as Record<string, unknown>[]) ?? []) {
            extractPatternNames(decl.id, loopVars);
          }
        }
        scopeStack.push(loopVars);
        visitLoopBody(body, line, headSnippet);
        scopeStack.pop();
        return;
      }

      case 'ForOfStatement':
      case 'ForInStatement': {
        const left = stmt.left as Record<string, unknown>;
        const body = stmt.body as Record<string, unknown>;
        const headSnippet = compactSnippet(code, sStart, body.start as number);
        emitPatch(
          sStart,
          sStart,
          20,
          `__step(${line}, ${JSON.stringify(headSnippet)}, ${buildProbe()}); `
        );

        const loopVars: string[] = [];
        if (left.type === 'VariableDeclaration') {
          for (const decl of (left.declarations as Record<string, unknown>[]) ?? []) {
            extractPatternNames(decl.id, loopVars);
          }
        } else {
          extractPatternNames(left, loopVars);
        }
        scopeStack.push(loopVars);
        visitLoopBody(body, line, headSnippet);
        scopeStack.pop();
        return;
      }

      case 'TryStatement': {
        visitStatement(stmt.block as Record<string, unknown>);
        const handler = stmt.handler as Record<string, unknown> | null;
        if (handler) {
          const catchVars: string[] = [];
          if (handler.param) extractPatternNames(handler.param, catchVars);
          scopeStack.push(catchVars);
          visitStatement(handler.body as Record<string, unknown>);
          scopeStack.pop();
        }
        if (stmt.finalizer) {
          visitStatement(stmt.finalizer as Record<string, unknown>);
        }
        return;
      }

      case 'SwitchStatement': {
        const disc = stmt.discriminant as Record<string, unknown>;
        const headSnippet = compactSnippet(code, sStart, (disc.end as number) + 1);
        emitPatch(
          sStart,
          sStart,
          20,
          `__step(${line}, ${JSON.stringify(headSnippet)}, ${buildProbe()}); `
        );
        for (const c of (stmt.cases as Record<string, unknown>[]) ?? []) {
          for (const cs of (c.consequent as Record<string, unknown>[]) ?? []) {
            visitStatement(cs);
          }
        }
        return;
      }

      default: {
        visitNestedExpressionsForInnerFns(stmt);
        const probe = buildProbe();
        emitPatch(
          sStart,
          sStart,
          25,
          `__step(${line}, ${JSON.stringify(snippet)}, ${probe}); `
        );
      }
    }
  };

  const program = ast as Node & { body?: Record<string, unknown>[] };
  for (const stmt of program.body ?? []) {
    visitStatement(stmt);
  }

  // Apply non-overlapping patches left-to-right
  patches.sort((a, b) => (a.start !== b.start ? a.start - b.start : a.priority - b.priority));

  let out = '';
  let cursor = PREFIX.length;
  for (const p of patches) {
    if (p.start < cursor) continue;
    out += code.slice(cursor, p.start) + p.text;
    cursor = p.end;
  }
  out += code.slice(cursor);

  return out;
}
