import {
  executeCustomTraceSync,
  type CustomSandboxResult,
  type SandboxLanguage,
} from './customTracer';

let seq = 0;

export function runCustomTraceInWorker(
  source: string,
  inputJson: string,
  lang: SandboxLanguage = 'js',
  timeoutMs = 1500
): Promise<CustomSandboxResult> {
  if (typeof Worker === 'undefined') {
    return Promise.resolve(executeCustomTraceSync(source, inputJson, lang));
  }

  return new Promise((resolve) => {
    const requestId = ++seq;
    const worker = new Worker(new URL('./sandbox.worker.ts', import.meta.url), {
      type: 'module',
    });

    const timer = window.setTimeout(() => {
      worker.terminate();
      resolve({
        ok: false,
        steps: [],
        logs: [],
        codeLines: source.split(/\r?\n/),
        arraySnapshots: [],
        stringSnapshots: [],
        visualHistory: { arrays: {}, strings: {}, matrices: {}, maps: {} },
        stepPointers: {},
        error: `Execution timed out after ${timeoutMs}ms (infinite loop protection).`,
      });
    }, timeoutMs);

    worker.onmessage = (
      e: MessageEvent<{ requestId: number; result: CustomSandboxResult }>
    ) => {
      if (e.data.requestId !== requestId) return;
      window.clearTimeout(timer);
      worker.terminate();
      resolve(e.data.result);
    };

    worker.onerror = (err) => {
      window.clearTimeout(timer);
      worker.terminate();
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
