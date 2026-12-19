import { executeCustomTraceSync, type SandboxLanguage } from './customTracer';

self.onmessage = (
  event: MessageEvent<{
    requestId: number;
    source: string;
    inputJson: string;
    lang: SandboxLanguage;
  }>
) => {
  const { requestId, source, inputJson, lang } = event.data;
  const result = executeCustomTraceSync(source, inputJson, lang);
  self.postMessage({ requestId, result });
};
