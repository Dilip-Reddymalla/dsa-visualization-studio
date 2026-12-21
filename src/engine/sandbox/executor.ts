import type { Node } from 'acorn';
import { TraceRecorder } from '@/engine/trace/TraceRecorder';
import { getSandboxAdapter } from './adapters';
import { createCLikeRuntime } from './adapters/cLikeRuntime';
import { createPyRuntime } from './adapters/pyRuntime';
import { extractErrorLine, formatSandboxError } from './errors';
import { instrumentCustomCode } from './instrumenter';
import {
  checkAstSecurity,
  checkJsSyntax,
  parseJsStrict,
  selectEntryFunctionsByCallGraph,
} from './jsSyntax';
import type {
  CustomSandboxResult,
  MultiVisualHistory,
  SandboxLanguage,
} from './types';
import { splitTopLevelCommaList } from './utils/lexerUtils';

const MAX_STEPS = 1000;
const MAX_LOGS = 500;
const MAX_ARRAY_ALLOC = 1_000_000;
const MAX_VAL_CHARS = 4000;

const INDEX_PTR_NAMES = new Set([
  'i',
  'j',
  'k',
  'l',
  'r',
  'lo',
  'hi',
  'mid',
  'left',
  'right',
  'idx',
  'index',
  'start',
  'end',
  'pos',
]);

const SHADOWED_GLOBALS = [
  'globalThis',
  'window',
  'self',
  'document',
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'EventSource',
  'importScripts',
  'indexedDB',
  'BroadcastChannel',
  'process',
  'require',
  'module',
  'global',
  'Function',
] as const;

function createSafeArrayCtor() {
  const SafeArray = function (this: unknown, ...args: unknown[]) {
    if (args.length === 1 && typeof args[0] === 'number') {
      const len = args[0];
      if (!Number.isInteger(len) || len < 0 || len > MAX_ARRAY_ALLOC) {
        throw new RangeError(
          `Memory limit exceeded: Array length ${len} exceeds sandbox cap (${MAX_ARRAY_ALLOC.toLocaleString()} elements).`
        );
      }
    }
    return new Array(...(args as [number]));
  } as unknown as ArrayConstructor;

  const safe = SafeArray as unknown as ArrayConstructor & {
    isArray: typeof Array.isArray;
    from: typeof Array.from;
    of: typeof Array.of;
  };
  safe.isArray = Array.isArray;
  safe.from = Array.from;
  safe.of = Array.of;
  Object.defineProperty(safe, 'prototype', { value: Array.prototype });
  return safe;
}

interface AutoEntryPlan {
  fnName: string;
  args: unknown[];
}

function buildAutoEntryPlan(
  rawSource: string,
  jsSource: string,
  parsedInput: unknown,
  ast?: Node
): AutoEntryPlan | null {
  let entryName: string | null = null;
  let paramNames: string[] = [];

  if (ast) {
    const ranked = selectEntryFunctionsByCallGraph(ast);
    if (ranked.length > 0) {
      entryName = ranked[0].name;
      paramNames = ranked[0].params;
    }
  }

  if (!entryName) {
    const fnRe = /^\s*function\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*\{/gm;
    let match: RegExpExecArray | null;
    while ((match = fnRe.exec(jsSource)) !== null) {
      const candidate = match[1];
      if (candidate === 'main') continue;
      entryName = candidate;
      paramNames = splitTopLevelCommaList(match[2])
        .map((p) => p.split(/[=:]/)[0].trim())
        .filter((n) => /^[A-Za-z_]\w*$/.test(n));
      break;
    }
  }

  if (!entryName) return null;

  const inputObj =
    parsedInput && typeof parsedInput === 'object' && !Array.isArray(parsedInput)
      ? (parsedInput as Record<string, unknown>)
      : {};

  const rawSigMatch = rawSource.match(
    new RegExp(`\\b${entryName}\\s*\\(([^)]*)\\)`)
  );
  const rawTypedParams = rawSigMatch
    ? splitTopLevelCommaList(rawSigMatch[1])
    : [];

  const args = paramNames.map((pName, idx) => {
    if (pName in inputObj) return inputObj[pName];

    const rawParam = rawTypedParams[idx] ?? pName;
    if (/vector\s*<\s*vector|List\s*<\s*List|int\s*\[\]\s*\[\]/i.test(rawParam)) {
      return inputObj.matrix ?? inputObj.grid ?? [
        [1, 2, 3],
        [4, 5, 6],
      ];
    }
    if (/vector\s*<\s*string|String\s*\[\]/i.test(rawParam)) {
      return inputObj.words ?? inputObj.strs ?? ['aa', 'bb'];
    }
    if (
      /vector\s*<|List\s*<|int\s*\[\]|number\[\]/i.test(rawParam) ||
      /^(arr|nums|prices|heights|A)$/i.test(pName)
    ) {
      if (Array.isArray(inputObj.arr)) return inputObj.arr;
      if (Array.isArray(inputObj.nums)) return inputObj.nums;
      return [3, 18, 7, 11];
    }
    if (
      /\b(?:string|String|str)\b/i.test(rawParam) ||
      /^(s|str|word|text|pattern)$/i.test(pName)
    ) {
      if (typeof inputObj.s === 'string') return inputObj.s;
      if (typeof inputObj.word === 'string') return inputObj.word;
      return 'aabb';
    }
    if (/\b(?:bool|boolean)\b/i.test(rawParam)) {
      return false;
    }
    if (/^(n|k|target|amount|sum|val|x)$/i.test(pName)) {
      return 5;
    }
    return /\b(?:int|long|double|float|size_t|number)\b/i.test(rawParam)
      ? 5
      : [3, 18, 7, 11];
  });

  return { fnName: entryName, args };
}

function formatVal(v: unknown): string {
  if (v === undefined) return 'void';
  if (typeof v === 'object' && v !== null) {
    try {
      const str = JSON.stringify(v);
      return str.length > MAX_VAL_CHARS ? `${str.slice(0, MAX_VAL_CHARS)}…` : str;
    } catch {
      return String(v);
    }
  }
  const s = String(v);
  return s.length > MAX_VAL_CHARS ? `${s.slice(0, MAX_VAL_CHARS)}…` : s;
}

function formatCompactArg(v: unknown): string {
  if (Array.isArray(v)) {
    return v.length > 4
      ? `[${v.slice(0, 3).join(',')}…(${v.length})]`
      : `[${v.join(',')}]`;
  }
  return formatVal(v);
}

export function executeCustomTraceSync(
  source: string,
  inputJson: string,
  lang: SandboxLanguage = 'js'
): CustomSandboxResult {
  const codeLines = source.split(/\r?\n/);
  let parsedInput: unknown;

  try {
    parsedInput = inputJson.trim() ? JSON.parse(inputJson) : {};
  } catch (err) {
    return {
      ok: false,
      steps: [],
      logs: [],
      codeLines,
      arraySnapshots: [],
      stringSnapshots: [],
      visualHistory: { arrays: {}, strings: {}, matrices: {}, maps: {} },
      stepPointers: {},
      error: `Invalid Custom Input JSON: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  const rec = new TraceRecorder({
    type: 'linear',
    expressionChain: 'Custom Sandbox',
  });

  const nodeStack: string[] = [];
  const logs: Array<{ stepIndex: number; text: string }> = [];
  const arraySnapshots: Array<{ stepIndex: number; array: number[]; label?: string }> = [];
  const stringSnapshots: Array<{ stepIndex: number; text: string; label?: string }> = [];
  const visualHistory: MultiVisualHistory = {
    arrays: {},
    strings: {},
    matrices: {},
    maps: {},
  };
  const stepPointers: Record<number, Record<string, number>> = {};
  const watchedVars: Record<string, string | number | boolean> = {};
  let stepCounter = 0;
  let lastActiveLine = 1;

  const guardSteps = () => {
    stepCounter += 1;
    if (stepCounter > MAX_STEPS) {
      throw new Error(
        `Execution halted: exceeded ${MAX_STEPS} trace steps (possible infinite loop or deep recursion).`
      );
    }
  };

  const recordVisualSnapshot = (k: string, v: unknown) => {
    const stepIdx = rec.getSteps().length;
    if (
      Array.isArray(v) &&
      v.length > 0 &&
      v.length <= 128 &&
      v.every((item) => typeof item === 'number' && Number.isFinite(item))
    ) {
      const prev = arraySnapshots[arraySnapshots.length - 1];
      const sameAsLast =
        prev &&
        prev.label === k &&
        prev.array.length === v.length &&
        prev.array.every((n, idx) => n === v[idx]);
      if (!sameAsLast) {
        arraySnapshots.push({ stepIndex: stepIdx, array: [...v], label: k });
      }

      const track = (visualHistory.arrays[k] ??= []);
      const last = track[track.length - 1];
      if (
        !last ||
        last.values.length !== v.length ||
        last.values.some((n, idx) => n !== v[idx])
      ) {
        track.push({ stepIndex: stepIdx, values: [...v] });
      }
    } else if (
      Array.isArray(v) &&
      v.length > 0 &&
      v.length <= 12 &&
      v.every(
        (row) =>
          Array.isArray(row) &&
          row.length > 0 &&
          row.length <= 16 &&
          row.every((cell) => typeof cell === 'number' && Number.isFinite(cell))
      )
    ) {
      const rows = (v as number[][]).map((r) => [...r]);
      const track = (visualHistory.matrices[k] ??= []);
      const serialized = JSON.stringify(rows);
      const last = track[track.length - 1];
      if (!last || JSON.stringify(last.rows) !== serialized) {
        track.push({ stepIndex: stepIdx, rows });
      }
    } else if (typeof v === 'string' && v.length >= 2 && v.length <= 24) {
      const prevStr = stringSnapshots[stringSnapshots.length - 1];
      if (!prevStr || prevStr.text !== v || prevStr.label !== k) {
        stringSnapshots.push({ stepIndex: stepIdx, text: v, label: k });
      }
      const track = (visualHistory.strings[k] ??= []);
      const last = track[track.length - 1];
      if (!last || last.text !== v) {
        track.push({ stepIndex: stepIdx, text: v });
      }
    } else if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
      const entries = Object.entries(v as Record<string, unknown>)
        .slice(0, 24)
        .map(([mk, mv]) => [mk, formatVal(mv)] as [string, string]);
      const track = (visualHistory.maps[k] ??= []);
      const serialized = JSON.stringify(entries);
      const last = track[track.length - 1];
      if (!last || JSON.stringify(last.entries) !== serialized) {
        track.push({ stepIndex: stepIdx, entries });
      }
    }
  };

  let __enter = (
    fnName: string,
    args: Record<string, unknown>,
    line: number
  ): string => {
    guardSteps();
    lastActiveLine = line;
    const parentId = nodeStack.length > 0 ? nodeStack[nodeStack.length - 1] : null;
    const argPreview = Object.values(args).map(formatCompactArg).join(', ');
    const vars: Record<string, string | number | boolean> = {};
    for (const [k, v] of Object.entries(args)) {
      vars[k] = formatVal(v);
      recordVisualSnapshot(k, v);
    }
    const id = rec.pushCall({
      parentId,
      label: `${fnName}(${argPreview})`,
      line,
      vars,
      message: `Enter ${fnName}(${argPreview})`,
      expressionEval: argPreview ? `args: ${argPreview}` : undefined,
    });
    nodeStack.push(id);
    return id;
  };

  const __step = (line: number, stmt: string, liveVars?: Record<string, unknown>) => {
    guardSteps();
    lastActiveLine = line;
    let activeId = nodeStack.length > 0 ? nodeStack[nodeStack.length - 1] : null;
    if (!activeId) {
      activeId = rec.pushCall({
        parentId: null,
        label: 'main()',
        line: 1,
        vars: { ...watchedVars },
        message: 'Top-level execution',
      });
      nodeStack.push(activeId);
    }

    const currentPtrs: Record<string, number> = {};
    const mergedVars: Record<string, string | number | boolean> = { ...watchedVars };
    if (liveVars) {
      for (const [k, v] of Object.entries(liveVars)) {
        if (v === undefined || typeof v === 'function') continue;
        if (k.startsWith('__ptr_') && typeof v === 'number' && Number.isInteger(v)) {
          currentPtrs[k.slice(6)] = v;
          continue;
        }
        if (INDEX_PTR_NAMES.has(k) && typeof v === 'number' && Number.isInteger(v)) {
          currentPtrs[k] = v;
        }
        mergedVars[k] =
          typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string'
            ? v
            : formatVal(v);
        recordVisualSnapshot(k, v);
      }
    }

    if (Object.keys(currentPtrs).length > 0) {
      stepPointers[rec.getSteps().length] = currentPtrs;
    }

    if (Object.keys(mergedVars).length > 0) {
      rec.updateFrameVars(activeId, mergedVars);
    }

    const evalPreview = Object.entries(mergedVars)
      .filter(([, val]) => String(val).length <= 24)
      .slice(0, 4)
      .map(([k, val]) => `${k}=${val}`)
      .join(' · ');

    rec.stepEval(activeId, line, stmt, evalPreview || undefined);
  };

  const __exit = (nodeId: string, retVal: unknown, line: number) => {
    guardSteps();
    lastActiveLine = line;
    const idx = nodeStack.lastIndexOf(nodeId);
    if (idx !== -1) nodeStack.splice(idx, 1);
    const formatted = formatVal(retVal);
    rec.returnCall(nodeId, line, formatted, `Return ${formatted}`, `return ${formatted}`);
  };

  const pushLog = (...args: unknown[]) => {
    const text = args.map(formatVal).join(' ');
    if (logs.length < MAX_LOGS) {
      logs.push({ stepIndex: rec.getSteps().length, text });
    }
  };

  const log = (...args: unknown[]) => {
    guardSteps();
    pushLog(...args);
  };

  const watch = (key: string, val: unknown) => {
    const formatted =
      typeof val === 'number' || typeof val === 'boolean' || typeof val === 'string'
        ? val
        : formatVal(val);
    watchedVars[key] = formatted;
    const activeId = nodeStack.length > 0 ? nodeStack[nodeStack.length - 1] : null;
    if (activeId) {
      rec.updateFrameVars(activeId, { [key]: formatted });
    }
  };

  const arrayView = (arr: unknown, label?: string) => {
    if (Array.isArray(arr)) {
      const nums = arr.map((v) => Number(v)).filter((n) => !Number.isNaN(n));
      arraySnapshots.push({
        stepIndex: rec.getSteps().length,
        array: nums,
        label,
      });
    }
  };

  const warnings: string[] = [];

  try {
    const adapter = getSandboxAdapter(lang);

    // Stage 1: Adapter syntax check (Python missing colon / delimiters, C/Java balanced delimiters)
    const userSyntaxErr = adapter.validateSyntax?.(source);
    if (userSyntaxErr) {
      return {
        ok: false,
        steps: [],
        logs: [],
        codeLines,
        arraySnapshots: [],
        stringSnapshots: [],
        visualHistory: { arrays: {}, strings: {}, matrices: {}, maps: {} },
        stepPointers: {},
        error: userSyntaxErr,
        errorLine: extractErrorLine(null, userSyntaxErr),
      };
    }

    const jsSource = adapter.transpileToJs(source);

    // Stage 2: Parse translated JS with Acorn (validates syntax + AST security without executing)
    const syntaxErr = checkJsSyntax(jsSource);
    if (syntaxErr) {
      const errorMsg = `Syntax error on line ${syntaxErr.line}: ${syntaxErr.message}`;
      return {
        ok: false,
        steps: [],
        logs: [],
        codeLines,
        arraySnapshots: [],
        stringSnapshots: [],
        visualHistory: { arrays: {}, strings: {}, matrices: {}, maps: {} },
        stepPointers: {},
        error: errorMsg,
        errorLine: syntaxErr.line,
      };
    }

    const ast = parseJsStrict(jsSource);
    const secErr = checkAstSecurity(ast);
    if (secErr) {
      const errorMsg = `Security restriction on line ${secErr.line}: ${secErr.message}`;
      return {
        ok: false,
        steps: [],
        logs: [],
        codeLines,
        arraySnapshots: [],
        stringSnapshots: [],
        visualHistory: { arrays: {}, strings: {}, matrices: {}, maps: {} },
        stepPointers: {},
        error: errorMsg,
        errorLine: secErr.line,
      };
    }

    const pyRt = createPyRuntime(log, pushLog);
    const clRt = createCLikeRuntime(log);
    const safeArray = createSafeArrayCtor();

    const autoPlan = buildAutoEntryPlan(source, jsSource, parsedInput, ast);
    const autoTail =
      autoPlan && /^[A-Za-z_]\w*$/.test(autoPlan.fnName)
        ? `\nelse if (__shouldAutoRun() && typeof ${autoPlan.fnName} === "function") { const __autoRes = ${autoPlan.fnName}(...__autoArgs); if (__autoRes !== undefined) log(${JSON.stringify(`${autoPlan.fnName}(...) =>`)}, __autoRes); }`
        : '';

    let instrumented = jsSource;
    try {
      instrumented = instrumentCustomCode(jsSource);
    } catch {
      warnings.push(
        'Step-by-step tracing skipped for an unsupported syntax construct; running untraced.'
      );
      instrumented = jsSource;
    }

    const paramList = [
      'input',
      '__enter',
      '__step',
      '__exit',
      '__guard',
      '__shouldAutoRun',
      '__autoArgs',
      '__py',
      '__cl',
      'log',
      'watch',
      'arrayView',
      'console',
      'Array',
      ...SHADOWED_GLOBALS,
    ];

    const runner = new Function(
      ...paramList,
      `"use strict";\nlet __hasEnteredMain = false;\nconst __origEnter = __enter;\n__enter = (n, a, l) => { if (n === "main") __hasEnteredMain = true; return __origEnter(n, a, l); };\n${instrumented}\nif (typeof main === "function" && !__hasEnteredMain) { main(); }${autoTail}`
    );

    const undefinedShadows = SHADOWED_GLOBALS.map(() => undefined);
    try {
      runner(
        parsedInput,
        __enter,
        __step,
        __exit,
        guardSteps,
        () => stepCounter === 0,
        autoPlan ? autoPlan.args : [],
        pyRt,
        clRt,
        log,
        watch,
        arrayView,
        {
          log,
          warn: log,
          error: log,
        },
        safeArray,
        ...undefinedShadows
      );
    } finally {
      pyRt.flushPrint();
    }

    while (nodeStack.length > 0) {
      const leftover = nodeStack.pop()!;
      rec.returnCall(leftover, lastActiveLine, 'done', 'Top-level finished');
    }

    rec.complete(lastActiveLine, 'Custom execution complete');
    return {
      ok: true,
      steps: rec.getSteps(),
      logs,
      warnings: warnings.length > 0 ? warnings : undefined,
      codeLines,
      arraySnapshots,
      stringSnapshots,
      visualHistory,
      stepPointers,
    };
  } catch (err) {
    const errorMsg = formatSandboxError(err);
    return {
      ok: false,
      steps: rec.getSteps(),
      logs,
      warnings: warnings.length > 0 ? warnings : undefined,
      codeLines,
      arraySnapshots,
      stringSnapshots,
      visualHistory,
      stepPointers,
      error: errorMsg,
      errorLine: extractErrorLine(err, errorMsg, lastActiveLine),
    };
  }
}
