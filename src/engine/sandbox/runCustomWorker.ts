import {
  executeCustomTraceSync,
  type CustomSandboxResult,
  type SandboxLanguage,
} from './customTracer';

let seq = 0;
let sharedWorker: Worker | null = null;
let activeCancel: (() => void) | null = null;

function getOrCreateWorker(): Worker {
  if (!sharedWorker) {
    sharedWorker = new Worker(new URL('./sandbox.worker.ts', import.meta.url), {
      type: 'module',
    });
  }
  return sharedWorker;
}

function disposeWorker() {
  if (sharedWorker) {
    sharedWorker.terminate();
    sharedWorker = null;
  }
}

export function runCustomTraceInWorker(
  source: string,
  inputJson: string,
  lang: SandboxLanguage = 'js',
  timeoutMs = 2500
): Promise<CustomSandboxResult> {
  if (typeof Worker === 'undefined') {
    return Promise.resolve(executeCustomTraceSync(source, inputJson, lang));
  }

  if (activeCancel) {
    activeCancel();
    activeCancel = null;
  }

  return new Promise((resolve) => {
    const requestId = ++seq;
    const isColdWorkerBoot = !sharedWorker;
    const effectiveTimeoutMs = isColdWorkerBoot ? Math.max(timeoutMs, 6000) : timeoutMs;
    const worker = getOrCreateWorker();
    let settled = false;

    const detachHandlers = () => {
      window.clearTimeout(timer);
      worker.onmessage = null;
      worker.onerror = null;
      if (activeCancel === cancelSuperseded) activeCancel = null;
    };

    const cancelSuperseded = () => {
      if (settled) return;
      settled = true;
      detachHandlers();
      disposeWorker();
      resolve({
        ok: false,
        steps: [],
        logs: [],
        codeLines: source.split(/\r?\n/),
        arraySnapshots: [],
        stringSnapshots: [],
        visualHistory: { arrays: {}, strings: {}, matrices: {}, maps: {} },
        stepPointers: {},
        error: 'Cancelled superseded execution.',
      });
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      detachHandlers();
      disposeWorker();
      resolve({
        ok: false,
        steps: [],
        logs: [],
        codeLines: source.split(/\r?\n/),
        arraySnapshots: [],
        stringSnapshots: [],
        visualHistory: { arrays: {}, strings: {}, matrices: {}, maps: {} },
        stepPointers: {},
        error: `Execution timed out after ${effectiveTimeoutMs}ms (infinite loop protection).`,
      });
    }, effectiveTimeoutMs);

    activeCancel = cancelSuperseded;

    worker.onmessage = (
      e: MessageEvent<{ requestId: number; result: CustomSandboxResult }>
    ) => {
      if (settled || e.data.requestId !== requestId) return;
      settled = true;
      detachHandlers();
      resolve(e.data.result);
    };

    worker.onerror = (err) => {
      if (settled) return;
      settled = true;
      detachHandlers();
      disposeWorker();
      resolve({
        ok: false,
        steps: [],
        logs: [],
        codeLines: source.split(/\r?\n/),
        arraySnapshots: [],
        stringSnapshots: [],
        visualHistory: { arrays: {}, strings: {}, matrices: {}, maps: {} },
        stepPointers: {},
        error: err.message || 'Worker execution failed',
      });
    };

    worker.postMessage({ requestId, source, inputJson, lang });
  });
}
