import { motion } from 'motion/react';
import { Table2, ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { DpAlgorithmStep } from '@/engine/trace/studioTypes';
import { cn } from '@/lib/utils';

interface DpTableCanvasProps {
  step: DpAlgorithmStep;
}

export function DpTableCanvas({ step }: DpTableCanvasProps) {
  return (
    <div
      data-testid="dp-stage-canvas"
      className="flex h-full flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden canvas-grid-bg"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)]/90 px-4 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Table2 className="h-4 w-4 text-[var(--dsa-active)]" />
          <span className="text-xs font-semibold">1D Tabulation DP Table (Coin Change)</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-[var(--muted-foreground)]">Coins:</span>
          {step.coins.map((c) => (
            <Badge key={c} variant={step.activeCoin === c ? 'base' : 'muted'}>
              {c}
            </Badge>
          ))}
        </div>
      </div>

      <div className="flex-1 flex flex-col justify-center gap-6 p-6">
        {/* Recurrence Banner */}
        <div className="mx-auto flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 font-mono text-xs shadow-sm">
          <span className="text-[var(--muted-foreground)]">Recurrence:</span>
          <span className="text-[var(--dsa-active)] font-semibold">
            dp[a] = min(dp[a], 1 + dp[a - coin])
          </span>
          {step.dependencyAmount !== null && (
            <>
              <ArrowRight className="h-3.5 w-3.5 text-[var(--dsa-base)]" />
              <span className="text-[var(--dsa-base)] font-semibold">
                dp[{step.dependencyAmount}] → dp[{step.activeAmount}]
              </span>
            </>
          )}
        </div>

        {/* DP Cells Grid */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {step.dp.map((val, amt) => {
            const isTarget = step.activeAmount === amt;
            const isDep = step.dependencyAmount === amt;
            const solved = val !== null;

            return (
              <motion.div
                key={amt}
                animate={{ scale: isTarget ? 1.09 : isDep ? 1.04 : 1 }}
                transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                className={cn(
                  'w-14 rounded-xl border-2 p-2 text-center font-mono transition-colors',
                  isTarget
                    ? 'border-[var(--dsa-active)] bg-[var(--dsa-active)]/20 text-[var(--dsa-active)] shadow-md'
                    : isDep
                      ? 'border-[var(--dsa-base)] bg-[var(--dsa-base)]/20 text-[var(--dsa-base)]'
                      : solved
                        ? 'border-[var(--dsa-returned)]/50 bg-[var(--dsa-returned)]/10 text-[var(--foreground)]'
                        : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--muted-foreground)]'
                )}
              >
                <div className="text-[10px] opacity-75">dp[{amt}]</div>
                <div className="mt-0.5 text-base font-bold">
                  {val === null ? '∞' : val}
                </div>
                {isTarget && (
                  <div className="mt-0.5 text-[9px] font-sans font-semibold uppercase">
                    Target
                  </div>
                )}
                {isDep && (
                  <div className="mt-0.5 text-[9px] font-sans font-semibold uppercase">
                    Source
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
