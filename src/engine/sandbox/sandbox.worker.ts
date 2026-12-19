import { executeCustomTraceSync, type SandboxLanguage } from './customTracer';

const postSafe = self.postMessage.bind(self);

// Harden dedicated worker surface against network/storage/message side effects from user code
const LOCKED_GLOBALS = [
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'EventSource',
  'importScripts',
  'indexedDB',
  'BroadcastChannel',
  'caches',
  'postMessage',
] as const;

for (const name of LOCKED_GLOBALS) {
  try {
    Object.defineProperty(self, name, {
      value: undefined,
      writable: false,
      configurable: true,
    });
  } catch {
    try {
      (self as unknown as Record<string, unknown>)[name] = undefined;
    } catch {
      // Ignore non-configurable worker host properties
    }
  }
}

self.onmessage = (
  event: MessageEvent<{
    requestId: number;
    source: string;
    inputJson: string;
    lang: SandboxLanguage;
  }>
) => {
  const { requestId, source, inputJson, lang } = event.data;
  try {
    const result = executeCustomTraceSync(source, inputJson, lang);
    postSafe({ requestId, result });
  } catch (err) {
    postSafe({
      requestId,
      result: {
        ok: false,
        steps: [],
        logs: [],
        codeLines: source.split(/\r?\n/),
        arraySnapshots: [],
        stringSnapshots: [],
        visualHistory: { arrays: {}, strings: {}, matrices: {}, maps: {} },
        stepPointers: {},
        error: err instanceof Error ? err.message : String(err),
      },
    });
  }
};
