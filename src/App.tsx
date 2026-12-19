import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Toaster, toast } from 'sonner';
import { ExploreHub } from '@/components/explore/ExploreHub';
import { CommandPalette } from '@/components/layout/CommandPalette';
import { DsaSidebar } from '@/components/layout/DsaSidebar';
import { StudioHeader } from '@/components/layout/StudioHeader';
import { PlaybackDock } from '@/components/playback/PlaybackDock';
import { AuxStagePanel } from '@/components/recursion/AuxStagePanel';
import { CallStackPanel } from '@/components/recursion/CallStackPanel';
import { CodeStepsPanel } from '@/components/recursion/CodeStepsPanel';
import { RecursionTreeCanvas } from '@/components/recursion/RecursionTreeCanvas';
import { ArrayStageCanvas } from '@/components/renderers/ArrayStageCanvas';
import { BstCanvas } from '@/components/renderers/BstCanvas';
import { DpTableCanvas } from '@/components/renderers/DpTableCanvas';
import { GraphCanvas } from '@/components/renderers/GraphCanvas';
import { RoadmapConceptPanel } from '@/components/renderers/RoadmapConceptPanel';
import { StackArrayCanvas } from '@/components/renderers/StackArrayCanvas';
import { CustomSandboxWorkspace } from '@/components/sandbox/CustomSandboxWorkspace';
import { Button } from '@/components/ui/button';
import { TooltipProvider } from '@/components/ui/tooltip';
import { NON_RECURSION_CONCEPT_MAP } from '@/engine/algorithms/liveRegistry';
import { RECURSION_ALGORITHM_MAP } from '@/engine/algorithms/recursion';
import { DSA_CATEGORIES, DSA_CATALOG, DSA_CONCEPT_MAP } from '@/engine/catalog/dsaCatalog';
import type { GenericTraceMetrics } from '@/engine/trace/studioTypes';
import { playStepTone } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { useStudioStore } from '@/store/useStudioStore';

export function App() {
  const {
    viewMode,
    homeCategory,
    conceptId,
    recInput,
    paramValue,
    customArrayText,
    steps,
    stepIndex,
    isPlaying,
    speed,
    language,
    theme,
    soundEnabled,
    autoFollow,
    sidebarOpen,
    setViewMode,
    setHomeCategory,
    selectConcept,
    setRecInput,
    setParamValue,
    setCustomArrayText,
    setStepIndex,
    stepForward,
    stepBackward,
    jumpToStart,
    jumpToEnd,
    togglePlay,
    setSpeed,
    setLanguage,
    setTheme,
    toggleSound,
    toggleAutoFollow,
    toggleSidebar,
    jumpToRecursionNode,
    hydrateFromLocation,
    getShareUrl,
  } = useStudioStore();

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const handleToggleSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileDrawerOpen((o) => !o);
    } else {
      toggleSidebar();
    }
  };

  const concept = DSA_CONCEPT_MAP[conceptId];
  const recDef =
    conceptId in RECURSION_ALGORITHM_MAP
      ? RECURSION_ALGORITHM_MAP[conceptId as keyof typeof RECURSION_ALGORITHM_MAP]
      : null;
  const nonRecDef = NON_RECURSION_CONCEPT_MAP[conceptId] ?? null;
  const activeCode = recDef?.code ?? nonRecDef?.code ?? null;
  const currentStep = steps[stepIndex] ?? steps[0];
  const prevStepRef = useRef(stepIndex);

  // Sync browser Back/Forward history navigation with URL query params
  useEffect(() => {
    const onPopState = () => hydrateFromLocation();
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [hydrateFromLocation]);

  // Playback timer in studio mode
  useEffect(() => {
    if (viewMode !== 'studio' || !isPlaying) return;
    const intervalMs = Math.max(85, Math.round(580 / speed));
    const id = window.setInterval(() => {
      stepForward();
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [viewMode, isPlaying, speed, stepForward]);

  // Step audio & completion toast
  useEffect(() => {
    if (viewMode !== 'studio' || !currentStep) return;
    if (prevStepRef.current !== stepIndex) {
      const depth =
        currentStep.kind === 'recursion' ? currentStep.metrics.activeDepth : (stepIndex % 6) + 1;
      playStepTone(currentStep.op, depth, soundEnabled);
      if (isPlaying && currentStep.op === 'COMPLETE') {
        toast.success(currentStep.message);
      }
      prevStepRef.current = stepIndex;
    }
  }, [viewMode, stepIndex, currentStep, soundEnabled, isPlaying]);

  // Global keyboard shortcuts (Ctrl/Cmd+K always active; playback keys in studio mode)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }

      if (viewMode !== 'studio') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepForward();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepBackward();
      } else if (e.key === 'r' || e.key === 'R' || e.key === 'Home') {
        e.preventDefault();
        jumpToStart();
      } else if (e.key === 'End') {
        e.preventDefault();
        jumpToEnd();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, togglePlay, stepForward, stepBackward, jumpToStart, jumpToEnd]);

  const dockMetrics: GenericTraceMetrics = useMemo(() => {
    if (!currentStep) return { items: [] };
    if (currentStep.kind !== 'recursion') return currentStep.metrics;
    const m = currentStep.metrics;
    const items: GenericTraceMetrics['items'] = [
      { label: 'Calls', value: m.totalCalls, tone: 'active' },
      { label: 'Base', value: m.baseCases, tone: 'base' },
    ];
    if (m.memoHits > 0) items.push({ label: 'Memo', value: m.memoHits, tone: 'memo' });
    if (m.prunedCount > 0) items.push({ label: 'Pruned', value: m.prunedCount, tone: 'pruned' });
    return { items };
  }, [currentStep]);

  const codeLocals = useMemo(() => {
    if (!currentStep) return { label: 'Locals', vars: {} };
    if (currentStep.kind === 'recursion') {
      const top = currentStep.callStack[currentStep.callStack.length - 1];
      return {
        label: top ? `${top.label} locals` : 'Execution finished',
        vars: top?.vars ?? {},
      };
    }
    return {
      label: `${concept?.shortTitle ?? 'Algorithm'} state`,
      vars: currentStep.locals,
    };
  }, [currentStep, concept?.shortTitle]);

  return (
    <TooltipProvider delayDuration={250}>
      <div className="min-h-screen flex flex-col gap-2.5 sm:gap-3 p-2 sm:p-3 bg-[var(--background)] text-[var(--foreground)] overflow-x-clip">
        <StudioHeader
          viewMode={viewMode}
          conceptId={conceptId}
          recInput={recInput}
          paramValue={paramValue}
          customArrayText={customArrayText}
          theme={theme}
          soundEnabled={soundEnabled}
          onSetViewMode={setViewMode}
          onToggleSidebar={handleToggleSidebar}
          onOpenCommandPalette={() => setPaletteOpen(true)}
          onChangeRecInput={setRecInput}
          onChangeParamValue={setParamValue}
          onChangeCustomArrayText={setCustomArrayText}
          onSelectTheme={setTheme}
          onToggleSound={toggleSound}
          onShare={getShareUrl}
        />

        {/* Mobile / Tablet Slide-Over DSA Drawer (< lg) */}
        <AnimatePresence>
          {mobileDrawerOpen && (
            <div
              data-testid="mobile-dsa-drawer"
              className="fixed inset-0 z-50 lg:hidden flex"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileDrawerOpen(false)}
                className="fixed inset-0 bg-black/60 backdrop-blur-sm"
              />
              <motion.div
                initial={{ x: -280 }}
                animate={{ x: 0 }}
                exit={{ x: -280 }}
                transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                className="relative z-10 h-full p-2.5 flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close DSA drawer"
                  className="absolute right-4 top-4 z-20 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-1 text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
                <DsaSidebar
                  activeConceptId={conceptId}
                  viewMode={viewMode}
                  onSelectConcept={(id) => {
                    selectConcept(id);
                    setMobileDrawerOpen(false);
                  }}
                  onOpenSandbox={() => {
                    setViewMode('sandbox');
                    setMobileDrawerOpen(false);
                  }}
                />
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Body: Sticky Collapsible All-DSA Sidebar + Scrollable Content */}
        <div className="flex-1 flex items-start gap-3">
          {sidebarOpen && (
            <div className="hidden lg:flex lg:sticky lg:top-3 lg:h-[calc(100vh-1.5rem)]">
              <DsaSidebar
                activeConceptId={conceptId}
                viewMode={viewMode}
                onSelectConcept={selectConcept}
                onOpenSandbox={() => setViewMode('sandbox')}
              />
            </div>
          )}

          {viewMode === 'explore' && (
            <ExploreHub
              selectedCategory={homeCategory}
              onSelectCategory={setHomeCategory}
              onSelectConcept={selectConcept}
              onOpenSandbox={() => setViewMode('sandbox')}
              onOpenCommandPalette={() => setPaletteOpen(true)}
            />
          )}

          {viewMode === 'sandbox' && <CustomSandboxWorkspace />}

          {viewMode === 'studio' && (
            <div className="flex-1 min-w-0 flex flex-col gap-3">
              {/* Concept > Topic Breadcrumb & Sibling Topic Switcher */}
              {concept && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setViewMode('explore')}
                      className="h-6 px-2 text-[11px]"
                    >
                      <ArrowLeft className="h-3 w-3" /> Home
                    </Button>
                    <ChevronRight className="h-3 w-3 text-[var(--muted-foreground)] shrink-0" />
                    <span className="text-[var(--muted-foreground)] truncate">
                      {DSA_CATEGORIES.find((c) => c.id === concept.category)?.label}
                    </span>
                    <ChevronRight className="h-3 w-3 text-[var(--muted-foreground)] shrink-0" />
                    <span className="font-semibold text-[var(--foreground)] truncate">
                      {concept.shortTitle}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {DSA_CATALOG.filter((c) => c.category === concept.category).map((sib) => (
                      <button
                        key={sib.id}
                        type="button"
                        onClick={() => selectConcept(sib.id)}
                        className={cn(
                          'rounded-md px-2 py-0.5 text-[11px] transition-colors cursor-pointer border',
                          sib.id === concept.id
                            ? 'bg-[var(--primary)]/15 border-[var(--primary)]/45 text-[var(--primary)] font-semibold'
                            : 'border-transparent text-[var(--muted-foreground)] hover:bg-[var(--surface-elevated)] hover:text-[var(--foreground)]'
                        )}
                      >
                        {sib.shortTitle}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {concept?.status === 'roadmap' || !currentStep || !activeCode ? (
                <div className="flex-1 min-h-0">
                  {concept && (
                    <RoadmapConceptPanel
                      concept={concept}
                      onExploreLive={() => setViewMode('explore')}
                    />
                  )}
                </div>
              ) : (
                <>
                  <main className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                    {/* Left: Multi-Renderer Stage */}
                    <section className="lg:col-span-7 flex flex-col gap-3 min-w-0">
                      {currentStep.kind === 'recursion' && (
                        <>
                          <div className="h-[310px] sm:h-[390px] xl:h-[460px]">
                            <RecursionTreeCanvas
                              step={currentStep}
                              autoFollow={autoFollow}
                              onToggleAutoFollow={toggleAutoFollow}
                              onSelectNode={jumpToRecursionNode}
                            />
                          </div>
                          <AuxStagePanel aux={currentStep.aux} />
                        </>
                      )}

                      {currentStep.kind === 'array' && (
                        <div className="min-h-[320px] sm:min-h-[400px]">
                          <ArrayStageCanvas
                            step={currentStep}
                            title={concept?.title ?? 'Array Algorithm'}
                          />
                        </div>
                      )}

                      {currentStep.kind === 'stack' && (
                        <div className="min-h-[340px] sm:min-h-[400px]">
                          <StackArrayCanvas step={currentStep} />
                        </div>
                      )}

                      {currentStep.kind === 'bst' && (
                        <div className="h-[320px] sm:h-[440px]">
                          <BstCanvas step={currentStep} />
                        </div>
                      )}

                      {currentStep.kind === 'graph' && (
                        <div className="h-[310px] sm:h-[420px]">
                          <GraphCanvas step={currentStep} />
                        </div>
                      )}

                      {currentStep.kind === 'dp' && (
                        <div className="min-h-[300px] sm:min-h-[380px]">
                          <DpTableCanvas step={currentStep} />
                        </div>
                      )}
                    </section>

                    {/* Right: Synchronized 5-Language Code Steps Tracer + Call Stack */}
                    <section className="lg:col-span-5 flex flex-col gap-3 min-w-0">
                      <CodeStepsPanel
                        code={activeCode}
                        activeLine={currentStep.line}
                        message={currentStep.message}
                        expressionEval={currentStep.expressionEval}
                        localsLabel={codeLocals.label}
                        locals={codeLocals.vars}
                        language={language}
                        onLanguageChange={setLanguage}
                      />

                      {currentStep.kind === 'recursion' && (
                        <CallStackPanel
                          frames={currentStep.callStack}
                          peakDepth={currentStep.metrics.peakDepth}
                          nodes={currentStep.nodes}
                          isCompleted={currentStep.op === 'COMPLETE'}
                          onSelectNode={jumpToRecursionNode}
                        />
                      )}
                    </section>
                  </main>

                  <div className="lg:sticky lg:bottom-3 z-30">
                    <PlaybackDock
                      metrics={dockMetrics}
                      stepIndex={stepIndex}
                      totalSteps={steps.length}
                      isPlaying={isPlaying}
                      speed={speed}
                      onTogglePlay={togglePlay}
                      onStepBackward={stepBackward}
                      onStepForward={stepForward}
                      onJumpStart={jumpToStart}
                      onJumpEnd={jumpToEnd}
                      onSeek={setStepIndex}
                      onSpeedChange={setSpeed}
                    />
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <CommandPalette
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          onSelectConcept={selectConcept}
          onOpenSandbox={() => setViewMode('sandbox')}
        />

        <Toaster
          position="bottom-right"
          theme={theme === 'swiss-paper' ? 'light' : 'dark'}
          richColors
        />
      </div>
    </TooltipProvider>
  );
}

export default App;
