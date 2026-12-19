import { TraceRecorder } from '@/engine/trace/TraceRecorder';
import { getSandboxAdapter } from './adapters';
import { instrumentCustomCode } from './instrumenter';
import type {
  CustomSandboxResult,
  MultiVisualHistory,
  SandboxLanguage,
} from './types';

const MAX_STEPS = 500;
const INDEX_PTR_NAMES = new Set([
  'i',
  'j',
  'k',
  'lo',
  'hi',
  'mid',
  'left',
  'right',
  'idx',
]);

function formatVal(v: unknown): string {
  if (v === undefined) return 'void';
  if (typeof v === 'object' && v !== null) {
    try {
      return JSON.stringify(v);
    } catch {
      return String(v);
    }
  }
  return String(v);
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
    } else if (
      typeof v === 'object' &&
      v !== null &&
      !Array.isArray(v)
    ) {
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

  const log = (...args: unknown[]) => {
    guardSteps();
    const text = args.map(formatVal).join(' ');
    if (logs.length < MAX_STEPS) {
      logs.push({ stepIndex: rec.getSteps().length, text });
    }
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

  try {
    const adapter = getSandboxAdapter(lang);

    // Stage 1: Validate user syntax directly (catches unclosed quotes, mismatched braces, missing `:` in Python)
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
      };
    }

    const jsSource = adapter.transpileToJs(source);

    // Stage 2: Pre-validate transpiled JS syntax before instrumentation so user syntax errors
    // surface cleanly rather than getting masked by instrumenter wrappers.
    try {
      new Function(
        'input',
        'log',
        'watch',
        'arrayView',
        'console',
        `"use strict";\n${jsSource}`
      );
    } catch (syntaxErr) {
      return {
        ok: false,
        steps: [],
        logs: [],
        codeLines,
        arraySnapshots: [],
        stringSnapshots: [],
        visualHistory: { arrays: {}, strings: {}, matrices: {}, maps: {} },
        stepPointers: {},
        error: `Syntax error: ${syntaxErr instanceof Error ? syntaxErr.message : String(syntaxErr)}`,
      };
    }

    const instrumented = instrumentCustomCode(jsSource);
    let runner: Function;
    try {
      runner = new Function(
        'input',
        '__enter',
        '__step',
        '__exit',
        '__guard',
        'log',
        'watch',
        'arrayView',
        'console',
        `"use strict";\nlet __hasEnteredMain = false;\nconst __origEnter = __enter;\n__enter = (n, a, l) => { if (n === "main") __hasEnteredMain = true; return __origEnter(n, a, l); };\n${instrumented}\nif (typeof main === "function" && !__hasEnteredMain) { main(); }`
      );
    } catch {
      // Fallback: run validated un-instrumented jsSource if instrumentation hit an unusual construct
      runner = new Function(
        'input',
        '__enter',
        '__step',
        '__exit',
        '__guard',
        'log',
        'watch',
        'arrayView',
        'console',
        `"use strict";\n${jsSource}\nif (typeof main === "function") { main(); }`
      );
    }

    runner(parsedInput, __enter, __step, __exit, guardSteps, log, watch, arrayView, {
      log,
      warn: log,
      error: log,
    });

    while (nodeStack.length > 0) {
      const leftover = nodeStack.pop()!;
      rec.returnCall(leftover, lastActiveLine, 'done', 'Top-level finished');
    }

    rec.complete(lastActiveLine, 'Custom execution complete');
    return {
      ok: true,
      steps: rec.getSteps(),
      logs,
      codeLines,
      arraySnapshots,
      stringSnapshots,
      visualHistory,
      stepPointers,
    };
  } catch (err) {
    return {
      ok: false,
      steps: rec.getSteps(),
      logs,
      codeLines,
      arraySnapshots,
      stringSnapshots,
      visualHistory,
      stepPointers,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
