import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  AlertTriangle,
  Terminal,
  Code2,
  Edit3,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';
import { PlaybackDock, type PlaybackDockProps } from '@/components/playback/PlaybackDock';
import { CallStackPanel } from '@/components/recursion/CallStackPanel';
import { CodeStepsPanel } from '@/components/recursion/CodeStepsPanel';
import { RecursionTreeCanvas } from '@/components/recursion/RecursionTreeCanvas';
import {
  MultiStateVisualizer,
  type ActiveArrayItem,
  type ActiveMapItem,
  type ActiveMatrixItem,
  type ActiveStringItem,
} from '@/components/sandbox/MultiStateVisualizer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  SANDBOX_ADAPTERS,
  getSandboxAdapter,
} from '@/engine/sandbox/adapters';
import {
  type CustomSandboxResult,
  type SandboxLanguage,
} from '@/engine/sandbox/customTracer';
import { SANDBOX_EXAMPLE } from '@/engine/sandbox/multiLangAdapter';
import { runCustomTraceInWorker } from '@/engine/sandbox/runCustomWorker';
import { loadPreferences, savePreferences } from '@/lib/preferences';
import { cn } from '@/lib/utils';
import { useStudioStore } from '@/store/useStudioStore';

function isDefaultExampleCode(codeText: string): boolean {
  const normalized = codeText.trim();
  return SANDBOX_ADAPTERS.some((a) => a.exampleCode.trim() === normalized);
}

export function CustomSandboxWorkspace() {
  const { sandboxLang, setSandboxLang, speed, setSpeed, autoFollow, toggleAutoFollow } =
    useStudioStore();

  const initialPrefs = useMemo(() => loadPreferences(), []);
  const initialCode = initialPrefs.sandboxCode ?? SANDBOX_EXAMPLE.code[sandboxLang];
  const initialInput = initialPrefs.sandboxInputJson ?? SANDBOX_EXAMPLE.inputJson;

  const [code, setCode] = useState(initialCode);
  const [inputJson, setInputJson] = useState(initialInput);
  const [editorMode, setEditorMode] = useState<'edit' | 'trace'>('edit');
  const [isRunning, setIsRunning] = useState(false);

  const [result, setResult] = useState<CustomSandboxResult>(() => ({
    ok: true,
    steps: [],
    logs: [],
    codeLines: initialCode.split(/\r?\n/),
    arraySnapshots: [],
    stringSnapshots: [],
    visualHistory: { arrays: {}, strings: {}, matrices: {}, maps: {} },
    stepPointers: {},
  }));
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const activeRunRef = useRef(0);
  const gutterRef = useRef<HTMLDivElement>(null);

  const editorLines = useMemo(() => code.split(/\r?\n/), [code]);
  const highlightedErrorLine =
    result.error && result.errorLine && result.errorLine <= editorLines.length
      ? result.errorLine
      : undefined;

  const currentStep = result.steps[stepIndex] ?? result.steps[0];

  useEffect(() => {
    void handleRun(initialCode, initialInput, sandboxLang, true);
    // Run initial trace inside the Web Worker on mount so main thread never blocks
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isPlaying || result.steps.length === 0) return;
    const ms = Math.max(85, Math.round(580 / speed));
    const id = window.setInterval(() => {
      setStepIndex((prev) => {
        if (prev < result.steps.length - 1) return prev + 1;
        setIsPlaying(false);
        return prev;
      });
    }, ms);
    return () => window.clearInterval(id);
  }, [isPlaying, speed, result.steps.length]);

  const handleRun = async (
    src = code,
    inp = inputJson,
    lang: SandboxLanguage = sandboxLang,
    silent = false
  ) => {
    const runId = ++activeRunRef.current;
    setIsRunning(true);
    setIsPlaying(false);
    const res = await runCustomTraceInWorker(src, inp, lang);
    if (runId !== activeRunRef.current) return;
    setIsRunning(false);
    setResult(res);
    setStepIndex(0);

    if (!res.ok) {
      if (!silent) toast.error(res.error || 'Custom execution error');
      setEditorMode('edit');
    } else if (!silent) {
      toast.success(`Captured ${res.steps.length} execution trace steps`);
      setEditorMode('trace');
    }
  };

  const handleSelectLanguage = (nextLang: SandboxLanguage) => {
    setSandboxLang(nextLang);
    if (isDefaultExampleCode(code)) {
      const nextCode = SANDBOX_EXAMPLE.code[nextLang];
      setCode(nextCode);
      savePreferences({ sandboxLang: nextLang, sandboxCode: nextCode });
      void handleRun(nextCode, inputJson, nextLang);
    } else {
      savePreferences({ sandboxLang: nextLang });
    }
  };

  const handleResetExample = () => {
    const nextCode = SANDBOX_EXAMPLE.code[sandboxLang];
    const nextInput = SANDBOX_EXAMPLE.inputJson;
    setCode(nextCode);
    setInputJson(nextInput);
    savePreferences({ sandboxCode: nextCode, sandboxInputJson: nextInput });
    void handleRun(nextCode, nextInput, sandboxLang);
  };

  const visibleLogs = useMemo(
    () => result.logs.filter((l) => l.stepIndex <= stepIndex),
    [result.logs, stepIndex]
  );

  const activeVisuals = useMemo(() => {
    const vh = result.visualHistory;
    const arrays: ActiveArrayItem[] = [];
    const strings: ActiveStringItem[] = [];
    const matrices: ActiveMatrixItem[] = [];
    const maps: ActiveMapItem[] = [];

    if (vh) {
      for (const [label, track] of Object.entries(vh.arrays)) {
        const matched = track.filter((t) => t.stepIndex <= stepIndex);
        const snap = matched[matched.length - 1] ?? track[0];
        if (snap) arrays.push({ label, values: snap.values });
      }
      for (const [label, track] of Object.entries(vh.matrices)) {
        const matched = track.filter((t) => t.stepIndex <= stepIndex);
        const snap = matched[matched.length - 1] ?? track[0];
        if (snap) matrices.push({ label, rows: snap.rows });
      }
      for (const [label, track] of Object.entries(vh.strings)) {
        const matched = track.filter((t) => t.stepIndex <= stepIndex);
        const snap = matched[matched.length - 1] ?? track[0];
        if (snap) strings.push({ label, text: snap.text });
      }
      for (const [label, track] of Object.entries(vh.maps)) {
        const matched = track.filter((t) => t.stepIndex <= stepIndex);
        const snap = matched[matched.length - 1] ?? track[0];
        if (snap) maps.push({ label, entries: snap.entries });
      }
    }

    return { arrays, strings, matrices, maps };
  }, [result.visualHistory, stepIndex]);

  const codeRecord = useMemo(
    () => ({
      ts: result.codeLines,
      py: result.codeLines,
      cpp: result.codeLines,
      java: result.codeLines,
      pseudo: result.codeLines,
    }),
    [result.codeLines]
  );

  const activeAdapter = getSandboxAdapter(sandboxLang);
  const activeSyntaxLang = activeAdapter.syntaxLang;
  const topFrame = currentStep?.callStack[currentStep.callStack.length - 1];

  const scalarLocals = useMemo(() => {
    if (!topFrame) return [];
    return Object.entries(topFrame.vars).filter(([, v]) => {
      const s = String(v);
      return !s.startsWith('[') && !s.startsWith('{');
    });
  }, [topFrame]);

  const pointerEntries = useMemo(() => {
    const stepPtrs = result.stepPointers?.[stepIndex];
    if (stepPtrs && Object.keys(stepPtrs).length > 0) {
      return Object.entries(stepPtrs);
    }
    const ptrNames = new Set(['i', 'j', 'k', 'lo', 'hi', 'mid', 'left', 'right', 'idx']);
    return scalarLocals.filter(
      ([k, v]) => ptrNames.has(k) && typeof v === 'number' && Number.isInteger(v)
    ) as Array<[string, number]>;
  }, [result.stepPointers, stepIndex, scalarLocals]);

  const nodeCount = currentStep ? Object.keys(currentStep.nodes).length : 0;
  const hasVisualStage =
    activeVisuals.arrays.length > 0 ||
    activeVisuals.matrices.length > 0 ||
    activeVisuals.strings.length > 0 ||
    activeVisuals.maps.length > 0;
  const isSmallCallTree = Boolean(hasVisualStage && nodeCount <= 3);

  const playbackProps: PlaybackDockProps | undefined = currentStep
    ? {
        metrics: {
          items: [
            { label: 'Calls', value: currentStep.metrics.totalCalls, tone: 'active' },
            { label: 'Peak Depth', value: currentStep.metrics.peakDepth, tone: 'memo' },
            { label: 'Returns', value: currentStep.metrics.returnsCount, tone: 'returned' },
          ],
        },
        stepIndex,
        totalSteps: result.steps.length,
        isPlaying,
        speed,
        onTogglePlay: () => {
          if (!isPlaying && stepIndex >= result.steps.length - 1) {
            setStepIndex(0);
            setIsPlaying(true);
          } else {
            setIsPlaying((p) => !p);
          }
        },
        onStepBackward: () => {
          setIsPlaying(false);
          setStepIndex((i) => Math.max(0, i - 1));
        },
        onStepForward: () => {
          setIsPlaying(false);
          setStepIndex((i) => Math.min(result.steps.length - 1, i + 1));
        },
        onJumpStart: () => {
          setIsPlaying(false);
          setStepIndex(0);
        },
        onJumpEnd: () => {
          setIsPlaying(false);
          setStepIndex(Math.max(0, result.steps.length - 1));
        },
        onSeek: (idx) => {
          setIsPlaying(false);
          setStepIndex(idx);
        },
        onSpeedChange: setSpeed,
      }
    : undefined;

  return (
    <div
      data-testid="custom-sandbox-workspace"
      className="flex-1 min-w-0 flex flex-col gap-3"
    >
      {/* Clean Single-Row Sandbox Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold">Custom Code & Input</span>

          <div className="flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-0.5">
            {SANDBOX_ADAPTERS.map((adapter) => (
              <button
                key={adapter.id}
                type="button"
                data-sandbox-lang={adapter.id}
                onClick={() => handleSelectLanguage(adapter.id)}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                  sandboxLang === adapter.id
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                )}
              >
                {adapter.label}
              </button>
            ))}
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleResetExample}
            title="Load clean example for current language"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Example
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-0.5">
            <button
              type="button"
              onClick={() => setEditorMode('edit')}
              className={cn(
                'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer',
                editorMode === 'edit'
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                  : 'text-[var(--muted-foreground)]'
              )}
            >
              <Edit3 className="h-3 w-3" /> Edit Code
            </button>
            <button
              type="button"
              onClick={() => setEditorMode('trace')}
              className={cn(
                'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer',
                editorMode === 'trace'
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                  : 'text-[var(--muted-foreground)]'
              )}
            >
              <Code2 className="h-3 w-3" /> Step Trace
            </button>
          </div>

          <Button
            size="sm"
            data-testid="run-custom-code-btn"
            onClick={() => void handleRun()}
            disabled={isRunning}
          >
            <Play className="h-3.5 w-3.5" />
            {isRunning ? 'Tracing...' : 'Run & Trace'}
          </Button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* Left: Multi-Array / Matrix / String / Map / Scalar Visualizer + Call Tree + Console */}
        <section className="lg:col-span-7 flex flex-col gap-3 min-w-0">
          <MultiStateVisualizer
            arrays={activeVisuals.arrays}
            strings={activeVisuals.strings}
            matrices={activeVisuals.matrices}
            maps={activeVisuals.maps}
            scalarLocals={scalarLocals}
            pointerEntries={pointerEntries}
          />

          <div className={isSmallCallTree ? 'h-[220px] sm:h-[240px]' : 'h-[300px] sm:h-[380px] xl:h-[440px]'}>
            {currentStep ? (
              <RecursionTreeCanvas
                step={currentStep}
                autoFollow={autoFollow}
                onToggleAutoFollow={toggleAutoFollow}
                onSelectNode={(nodeId) => {
                  const node = currentStep.nodes[nodeId];
                  if (node) {
                    setStepIndex(node.spawnStep);
                    setIsPlaying(false);
                  }
                }}
                playback={playbackProps}
              />
            ) : (
              <div className="flex h-full items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-xs text-[var(--muted-foreground)]">
                Fix syntax/input error and click "Run & Trace" to visualize your code.
              </div>
            )}
          </div>

          {/* Scrollable Console Log Stage */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-3.5 py-2 bg-[var(--surface-subtle)]">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <Terminal className="h-3.5 w-3.5 text-[var(--dsa-memo)]" />
                Console Output
              </span>
              <Badge variant="muted">Web Worker · 2.5s / 1,000-step limit</Badge>
            </div>
            <div className="p-3 font-mono text-xs min-h-[84px] max-h-48 overflow-y-auto space-y-1">
              {result.warnings && result.warnings.length > 0 && (
                <div
                  data-testid="sandbox-warnings-banner"
                  className="mb-1.5 rounded-lg border border-[var(--dsa-base)]/40 bg-[var(--dsa-base)]/12 px-2.5 py-1.5 text-[11px] text-[var(--dsa-base)]"
                >
                  {result.warnings.map((w, idx) => (
                    <div key={idx}>{w}</div>
                  ))}
                </div>
              )}
              {result.error ? (
                <div className="flex items-start gap-2 text-[var(--dsa-pruned)]">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span className="break-words">{result.error}</span>
                </div>
              ) : visibleLogs.length === 0 ? (
                <span className="text-[var(--muted-foreground)]">
                  Edit the example or paste your own code, then click Run & Trace.
                </span>
              ) : (
                visibleLogs.map((entry, idx) => (
                  <div key={idx} className="text-[var(--dsa-returned)]">
                    <span className="text-[var(--muted-foreground)] mr-2">
                      [step {entry.stepIndex + 1}]
                    </span>
                    {entry.text}
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Right: Directly Editable Code / Step Trace + Custom Input JSON + Call Stack */}
        <section className="lg:col-span-5 flex flex-col gap-3 min-w-0">
          {editorMode === 'edit' || !currentStep ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden flex flex-col">
              <div className="flex items-center justify-between border-b border-[var(--border)] px-3.5 py-2 bg-[var(--surface-subtle)]">
                <span className="text-xs font-semibold">
                  Code Editor ({activeAdapter.label})
                </span>
                <span className="text-[10px] text-[var(--muted-foreground)]">
                  Optional global <code className="text-[var(--dsa-active)]">input</code>
                </span>
              </div>
              <div className="flex items-stretch bg-[var(--surface)] min-h-[260px] max-h-[440px]">
                <div
                  ref={gutterRef}
                  aria-hidden="true"
                  className="w-10 shrink-0 select-none overflow-hidden border-r border-[var(--border)] bg-[var(--surface-subtle)] py-3 font-mono text-[11px] leading-6 text-right"
                >
                  {editorLines.map((_, idx) => {
                    const lineNo = idx + 1;
                    const isErrLine = highlightedErrorLine === lineNo;
                    return (
                      <div
                        key={lineNo}
                        data-error-line-gutter={isErrLine ? 'true' : undefined}
                        className={cn(
                          'px-2',
                          isErrLine
                            ? 'bg-[var(--dsa-pruned)]/25 text-[var(--dsa-pruned)] font-bold'
                            : 'text-[var(--muted-foreground)]/60'
                        )}
                      >
                        {lineNo}
                      </div>
                    );
                  })}
                </div>
                <textarea
                  data-testid="custom-code-textarea"
                  value={code}
                  onChange={(e) => {
                    const next = e.target.value;
                    setCode(next);
                    savePreferences({ sandboxCode: next });
                  }}
                  onScroll={(e) => {
                    if (gutterRef.current) {
                      gutterRef.current.scrollTop = e.currentTarget.scrollTop;
                    }
                  }}
                  spellCheck={false}
                  wrap="off"
                  rows={12}
                  className="flex-1 min-w-0 min-h-[260px] max-h-[440px] overflow-auto bg-[var(--surface)] p-3 font-mono text-xs leading-6 outline-none resize-y"
                />
              </div>
              {result.error && (
                <div
                  data-testid="sandbox-error-banner"
                  className="flex flex-col gap-1 border-t border-[var(--dsa-pruned)]/40 bg-[var(--dsa-pruned)]/12 px-3 py-2 font-mono text-xs text-[var(--dsa-pruned)]"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span className="break-words">{result.error}</span>
                  </div>
                  {highlightedErrorLine && (
                    <div
                      data-testid="sandbox-error-line-preview"
                      className="rounded border border-[var(--dsa-pruned)]/35 bg-[var(--surface)]/80 px-2 py-1 text-[11px] text-[var(--foreground)] overflow-x-auto whitespace-pre"
                    >
                      <span className="text-[var(--dsa-pruned)] font-semibold mr-2">
                        L{highlightedErrorLine}:
                      </span>
                      {editorLines[highlightedErrorLine - 1]}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <CodeStepsPanel
              code={codeRecord}
              activeLine={currentStep.line}
              message={currentStep.message}
              expressionEval={currentStep.expressionEval}
              localsLabel={topFrame ? `${topFrame.label} locals` : 'Locals'}
              locals={topFrame?.vars ?? {}}
              language={activeSyntaxLang}
              onLanguageChange={() => {}}
              hideLanguageSwitcher
            />
          )}

          {/* Scrollable Custom Input JSON */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-3.5 py-2 bg-[var(--surface-subtle)]">
              <span className="text-xs font-semibold">Custom Input (JSON)</span>
              <span className="text-[10px] text-[var(--muted-foreground)]">
                Available as <code className="text-[var(--dsa-active)]">input</code>
              </span>
            </div>
            <textarea
              data-testid="custom-input-textarea"
              value={inputJson}
              onChange={(e) => {
                const next = e.target.value;
                setInputJson(next);
                savePreferences({ sandboxInputJson: next });
              }}
              spellCheck={false}
              rows={4}
              className="w-full min-h-[110px] max-h-[240px] overflow-auto bg-[var(--surface)] p-3 font-mono text-xs leading-5 outline-none resize-y"
            />
          </div>

          {currentStep && (
            <CallStackPanel
              frames={currentStep.callStack}
              peakDepth={currentStep.metrics.peakDepth}
              nodes={currentStep.nodes}
              isCompleted={currentStep.op === 'COMPLETE'}
              onSelectNode={(nodeId) => {
                const node = currentStep.nodes[nodeId];
                if (node) {
                  setStepIndex(node.spawnStep);
                  setIsPlaying(false);
                }
              }}
            />
          )}
        </section>
      </div>

      {/* Sticky Playback Dock on desktop, natural flow on mobile */}
      {playbackProps && (
        <div className="lg:sticky lg:bottom-3 z-30">
          <PlaybackDock {...playbackProps} />
        </div>
      )}
    </div>
  );
}
