import {
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
} from 'lucide-react';
import { NumberTicker } from '@/components/motion/NumberTicker';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { GenericTraceMetrics } from '@/engine/trace/studioTypes';
import { PLAYBACK_SPEEDS } from '@/lib/preferences';
import { cn } from '@/lib/utils';

const TONE_COLOR: Record<string, string> = {
  active: 'text-[var(--dsa-active)]',
  base: 'text-[var(--dsa-base)]',
  memo: 'text-[var(--dsa-memo)]',
  returned: 'text-[var(--dsa-returned)]',
  pruned: 'text-[var(--dsa-pruned)]',
};

export interface PlaybackDockProps {
  metrics: GenericTraceMetrics;
  stepIndex: number;
  totalSteps: number;
  isPlaying: boolean;
  speed: number;
  onTogglePlay: () => void;
  onStepBackward: () => void;
  onStepForward: () => void;
  onJumpStart: () => void;
  onJumpEnd: () => void;
  onSeek: (idx: number) => void;
  onSpeedChange: (speed: number) => void;
}

export function PlaybackDock({
  metrics,
  stepIndex,
  totalSteps,
  isPlaying,
  speed,
  onTogglePlay,
  onStepBackward,
  onStepForward,
  onJumpStart,
  onJumpEnd,
  onSeek,
  onSpeedChange,
}: PlaybackDockProps) {
  return (
    <div
      data-testid="playback-dock"
      className="rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)]/95 px-3 py-2 sm:px-4 sm:py-2.5 shadow-lg backdrop-blur-md"
    >
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        {/* Transport Controls */}
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={onJumpStart}
                disabled={stepIndex === 0}
                aria-label="Reset to start"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Reset (R)</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={onJumpStart}
                disabled={stepIndex === 0}
                aria-label="Jump to first step"
              >
                <SkipBack className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>First step</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="secondary"
                size="icon-sm"
                onClick={onStepBackward}
                disabled={stepIndex === 0}
                aria-label="Step backward"
              >
                <StepBack className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Step back (←)</TooltipContent>
          </Tooltip>

          <Button
            variant="default"
            size="sm"
            onClick={onTogglePlay}
            data-testid="play-pause-btn"
            className="min-w-[82px]"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" /> Pause
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" /> Play
              </>
            )}
          </Button>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="secondary"
                size="icon-sm"
                onClick={onStepForward}
                disabled={stepIndex >= totalSteps - 1}
                aria-label="Step forward"
              >
                <StepForward className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Step forward (→)</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={onJumpEnd}
                disabled={stepIndex >= totalSteps - 1}
                aria-label="Jump to last step"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Jump to end</TooltipContent>
          </Tooltip>
        </div>

        {/* Scrubber */}
        <div className="flex flex-1 items-center gap-2.5 w-full min-w-0 lg:max-w-md">
          <span className="font-mono text-[11px] text-[var(--muted-foreground)] shrink-0">
            Step{' '}
            <span className="text-[var(--foreground)] font-semibold">
              {stepIndex + 1}
            </span>
            /{totalSteps}
          </span>
          <Slider
            aria-label="Timeline step scrubber"
            value={[stepIndex]}
            min={0}
            max={Math.max(0, totalSteps - 1)}
            step={1}
            onValueChange={([v]) => onSeek(v)}
          />
        </div>

        {/* Telemetry + Speed */}
        <div className="flex flex-wrap items-center justify-between gap-3 lg:justify-end">
          <div className="flex items-center gap-3 text-[11px]">
            {metrics.items.map((item) => (
              <div key={item.label} className="flex items-center gap-1">
                <span className="text-[var(--muted-foreground)]">{item.label}</span>
                <NumberTicker
                  value={item.value}
                  className={cn(
                    'font-semibold',
                    TONE_COLOR[item.tone ?? 'active']
                  )}
                />
              </div>
            ))}
          </div>

          <div
            data-testid="speed-controls"
            className="flex flex-wrap items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-0.5"
          >
            {PLAYBACK_SPEEDS.map((s) => {
              const stepSeconds = (0.58 / s).toFixed(s < 0.5 ? 1 : 2);
              return (
                <Tooltip key={s}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      data-speed-option={String(s)}
                      onClick={() => onSpeedChange(s)}
                      className={cn(
                        'rounded-md px-1.5 py-0.5 font-mono text-[11px] transition-colors cursor-pointer',
                        speed === s
                          ? 'bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold'
                          : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                      )}
                    >
                      {s}x
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{s}x ({stepSeconds}s / step)</TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
