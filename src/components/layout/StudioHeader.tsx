import { motion } from 'motion/react';
import {
  Compass,
  Cpu,
  FlaskConical,
  Keyboard,
  Palette,
  PanelLeft,
  Search,
  Share2,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import * as Popover from '@radix-ui/react-popover';
import { toast } from 'sonner';
import { StudioLogo } from '@/components/brand/StudioLogo';
import { ConceptFlipModal } from '@/components/motion/ConceptFlipModal';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { NON_RECURSION_CONCEPT_MAP } from '@/engine/algorithms/liveRegistry';
import { RECURSION_ALGORITHM_MAP } from '@/engine/algorithms/recursion';
import { DSA_CONCEPT_MAP } from '@/engine/catalog/dsaCatalog';
import type { RecursionInputConfig } from '@/engine/trace/types';
import { THEMES, cn, type ThemeId } from '@/lib/utils';
import type { StudioViewMode } from '@/store/useStudioStore';

interface StudioHeaderProps {
  viewMode: StudioViewMode;
  conceptId: string;
  recInput: RecursionInputConfig;
  paramValue: number;
  customArrayText: string;
  theme: ThemeId;
  soundEnabled: boolean;
  onSetViewMode: (mode: StudioViewMode) => void;
  onToggleSidebar: () => void;
  onOpenCommandPalette: () => void;
  onChangeRecInput: (patch: Partial<RecursionInputConfig>) => void;
  onChangeParamValue: (val: number) => void;
  onChangeCustomArrayText: (text: string) => void;
  onSelectTheme: (theme: ThemeId, originEl?: HTMLElement | null) => void;
  onToggleSound: () => void;
  onShare: () => string;
}

export function StudioHeader({
  viewMode,
  conceptId,
  recInput,
  paramValue,
  customArrayText,
  theme,
  soundEnabled,
  onSetViewMode,
  onToggleSidebar,
  onOpenCommandPalette,
  onChangeRecInput,
  onChangeParamValue,
  onChangeCustomArrayText,
  onSelectTheme,
  onToggleSound,
  onShare,
}: StudioHeaderProps) {
  const concept = DSA_CONCEPT_MAP[conceptId];
  const recDef =
    conceptId in RECURSION_ALGORITHM_MAP
      ? RECURSION_ALGORITHM_MAP[conceptId as keyof typeof RECURSION_ALGORITHM_MAP]
      : null;
  const nonRecDef = NON_RECURSION_CONCEPT_MAP[conceptId] ?? null;

  const supportsCustomArray =
    conceptId === 'mergeSort' ||
    conceptId === 'subsets' ||
    Boolean(nonRecDef?.supportsCustomArray);

  const handleCopyShare = async () => {
    const url = onShare();
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Shareable state URL copied to clipboard');
    } catch {
      toast.success('URL hash updated in address bar');
    }
  };

  return (
    <header className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-2.5 sm:px-3.5 py-2 shadow-sm">
      {/* Top / Left: Sidebar Toggle + Global DSA Brand + View Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2 sm:gap-2.5">
        <div className="flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                data-testid="sidebar-toggle-btn"
                onClick={onToggleSidebar}
                aria-label="Toggle DSA sidebar"
              >
                <PanelLeft className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Toggle DSA Navigator</TooltipContent>
          </Tooltip>

          <div className="flex items-center gap-2 sm:pr-2 sm:border-r border-[var(--border)]">
            <StudioLogo size={32} />
            <div>
              <h1 className="font-display text-xs sm:text-sm font-bold leading-tight tracking-tight">
                DSA Visualization Studio
              </h1>
              <p className="hidden sm:block text-[10px] text-[var(--muted-foreground)]">
                All Data Structures & Algorithms · Frontend-Only
              </p>
            </div>
          </div>
        </div>

        {/* Top-Level Navigation Switcher */}
        <nav
          aria-label="Studio mode"
          className="flex w-full sm:w-auto items-center justify-between sm:justify-start gap-0.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-0.5"
        >
          {(
            [
              { id: 'explore', label: 'Home', icon: Compass },
              { id: 'studio', label: 'Visualizer', icon: Cpu },
              { id: 'sandbox', label: 'Custom Code', icon: FlaskConical },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-view-tab={tab.id}
                onClick={() => onSetViewMode(tab.id)}
                className={cn(
                  'relative flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-lg px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                  active
                    ? 'text-[var(--primary-foreground)]'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="studio-view-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-[var(--primary)]"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <Button
          variant="outline"
          size="sm"
          onClick={onOpenCommandPalette}
          data-testid="cmd-k-btn"
          className="hidden sm:inline-flex text-[var(--muted-foreground)]"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Jump to DSA...</span>
          <kbd className="hidden md:inline rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] border border-[var(--border)]">
            Ctrl+K
          </kbd>
        </Button>
      </div>

      {/* Bottom / Right: Contextual Parameters + Custom Array Input + Theme + Actions */}
      <div className="flex flex-wrap items-center justify-between sm:justify-end gap-1.5 sm:gap-2">
        <Button
          variant="outline"
          size="icon-sm"
          onClick={onOpenCommandPalette}
          aria-label="Search DSA concepts"
          className="sm:hidden text-[var(--muted-foreground)]"
        >
          <Search className="h-3.5 w-3.5" />
        </Button>
        {viewMode === 'studio' && recDef && (
          <>
            <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1">
              <span className="text-[11px] text-[var(--muted-foreground)] font-medium">
                {recDef.paramLabel}:
              </span>
              <span className="font-mono text-xs font-bold text-[var(--dsa-active)] w-4 text-center">
                {recInput.n}
              </span>
              <Slider
                aria-label={recDef.paramLabel}
                className="w-20"
                value={[recInput.n]}
                min={recDef.minN}
                max={recDef.maxN}
                step={1}
                onValueChange={([val]) => onChangeRecInput({ n: val })}
              />
            </div>

            {recDef.supportsMemoToggle && (
              <label className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1 cursor-pointer">
                <span className="text-[11px] font-medium">Memoize</span>
                <Switch
                  checked={Boolean(recInput.memoized)}
                  onCheckedChange={(checked) => onChangeRecInput({ memoized: checked })}
                  aria-label="Toggle memoization"
                />
              </label>
            )}

            <ConceptFlipModal algorithm={recDef} memoized={recInput.memoized} />
          </>
        )}

        {viewMode === 'studio' && nonRecDef && (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1">
            <span className="text-[11px] text-[var(--muted-foreground)] font-medium">
              {nonRecDef.paramLabel}:
            </span>
            <span className="font-mono text-xs font-bold text-[var(--dsa-active)] min-w-5 text-center">
              {paramValue}
            </span>
            <Slider
              aria-label={nonRecDef.paramLabel}
              className="w-20"
              value={[paramValue]}
              min={nonRecDef.minParam}
              max={nonRecDef.maxParam}
              step={1}
              onValueChange={([val]) => onChangeParamValue(val)}
            />
          </div>
        )}

        {/* Custom Input Popover for Array/Target Concepts */}
        {viewMode === 'studio' && supportsCustomArray && (
          <Popover.Root>
            <Popover.Trigger asChild>
              <Button variant="secondary" size="sm" data-testid="custom-input-btn">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--dsa-memo)]" />
                <span className="hidden sm:inline">Custom Input</span>
              </Button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                sideOffset={8}
                align="end"
                className="z-50 w-72 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-3.5 shadow-2xl space-y-2.5"
              >
                <div className="text-xs font-semibold">
                  Custom Array for {concept?.shortTitle}
                </div>
                <p className="text-[11px] text-[var(--muted-foreground)]">
                  Enter comma-separated integers (up to 10 values; Binary Search auto-sorts).
                </p>
                <input
                  data-testid="custom-array-input"
                  value={customArrayText}
                  onChange={(e) => onChangeCustomArrayText(e.target.value)}
                  placeholder="e.g. 12, 4, 19, 7, 3, 15"
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1.5 font-mono text-xs outline-none focus:border-[var(--primary)]"
                />
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        )}

        {/* Theme Switcher with Clip-Path Reveal */}
        <Popover.Root>
          <Popover.Trigger asChild>
            <Button
              variant="secondary"
              size="sm"
              aria-label="Select theme"
              data-testid="theme-trigger"
            >
              <Palette className="h-3.5 w-3.5 text-[var(--primary)]" />
              <span className="hidden md:inline">Theme</span>
            </Button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              sideOffset={8}
              align="end"
              className="z-50 w-64 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-2 shadow-2xl"
            >
              <div className="px-2 py-1 text-[11px] font-semibold text-[var(--muted-foreground)] uppercase tracking-wider">
                Studio Themes
              </div>
              <div className="mt-1 space-y-1">
                {THEMES.map((t) => {
                  const active = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      data-theme-option={t.id}
                      onClick={(e) => onSelectTheme(t.id, e.currentTarget)}
                      className={cn(
                        'w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer',
                        active
                          ? 'bg-[var(--primary)]/15 border border-[var(--primary)]/40'
                          : 'hover:bg-[var(--surface-elevated)] border border-transparent'
                      )}
                    >
                      <div>
                        <div className="text-xs font-semibold">{t.label}</div>
                        <div className="text-[10px] text-[var(--muted-foreground)]">
                          {t.tagline}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {t.swatch.map((hex) => (
                          <span
                            key={hex}
                            className="h-3 w-3 rounded-full border border-white/15"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onToggleSound}
              aria-label="Toggle step audio"
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-[var(--dsa-memo)]" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>Audio ({soundEnabled ? 'On' : 'Off'})</TooltipContent>
        </Tooltip>

        <Popover.Root>
          <Popover.Trigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Keyboard shortcuts">
              <Keyboard className="h-3.5 w-3.5" />
            </Button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              sideOffset={8}
              align="end"
              className="z-50 w-56 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-3 text-xs shadow-xl space-y-1.5"
            >
              <div className="font-semibold mb-1">Keyboard Shortcuts</div>
              {[
                ['Ctrl/Cmd+K', 'Search DSA'],
                ['Space', 'Play / Pause'],
                ['← / →', 'Step Back / Forward'],
                ['R', 'Reset to Step 1'],
                ['Home / End', 'Jump Start / End'],
              ].map(([k, label]) => (
                <div key={k} className="flex items-center justify-between">
                  <span className="text-[var(--muted-foreground)]">{label}</span>
                  <kbd className="rounded border border-[var(--border)] bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-[10px]">
                    {k}
                  </kbd>
                </div>
              ))}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="secondary" size="sm" onClick={handleCopyShare}>
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Share</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Copy shareable state URL</TooltipContent>
        </Tooltip>
      </div>
    </header>
  );
}
