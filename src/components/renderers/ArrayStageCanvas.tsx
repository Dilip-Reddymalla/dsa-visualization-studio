import { motion } from 'motion/react';
import { BarChart3 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { ArrayAlgorithmStep } from '@/engine/trace/studioTypes';
import { cn } from '@/lib/utils';

interface ArrayStageCanvasProps {
  step: ArrayAlgorithmStep;
  title: string;
}

export function ArrayStageCanvas({ step, title }: ArrayStageCanvasProps) {
  const maxVal = Math.max(...step.array, 1);

  return (
    <div
      data-testid="array-stage-canvas"
      className="flex h-full flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden canvas-grid-bg"
    >
      <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/90 px-4 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[var(--dsa-active)]" />
          <span className="text-xs font-semibold">{title}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {Object.entries(step.pointers).map(([name, idx]) => (
            <Badge key={name} variant="active">
              {name}={idx}
            </Badge>
          ))}
        </div>
      </div>

      <div className="flex-1 flex flex-col justify-center px-3 sm:px-6 py-6 sm:py-8 overflow-x-auto">
        <div className="flex items-end justify-center gap-2 sm:gap-2.5 min-w-max sm:min-w-0 h-52 sm:h-60 mx-auto sm:mx-0">
          {step.array.map((val, idx) => {
            const isSorted = step.sorted.includes(idx);
            const isSwapping = step.swapping.includes(idx);
            const isComparing = step.comparing.includes(idx);
            const isDiscarded = step.discarded.includes(idx);
            const isFound = step.foundIndex === idx;
            const heightPct = 24 + (val / maxVal) * 76;

            const activePointers = Object.entries(step.pointers)
              .filter(([, pIdx]) => pIdx === idx)
              .map(([pName]) => pName);

            return (
              <div
                key={idx}
                className="flex flex-col items-center justify-end w-9 sm:w-auto sm:flex-1 sm:max-w-14 h-full gap-1.5"
              >
                <motion.div
                  layout
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  style={{ height: `${heightPct}%` }}
                  className={cn(
                    'w-full rounded-t-xl border-2 flex items-end justify-center pb-2 font-mono text-xs font-bold shadow-sm transition-colors',
                    isFound || isSorted
                      ? 'bg-[var(--dsa-returned)]/25 border-[var(--dsa-returned)] text-[var(--dsa-returned)]'
                      : isSwapping
                        ? 'bg-[var(--dsa-pruned)]/25 border-[var(--dsa-pruned)] text-[var(--dsa-pruned)]'
                        : isComparing
                          ? 'bg-[var(--dsa-base)]/25 border-[var(--dsa-base)] text-[var(--dsa-base)]'
                          : isDiscarded
                            ? 'bg-[var(--surface-subtle)] border-[var(--border)] text-[var(--muted-foreground)] opacity-35'
                            : 'bg-[var(--dsa-active)]/15 border-[var(--dsa-active)]/60 text-[var(--foreground)]'
                  )}
                >
                  {val}
                </motion.div>

                <span className="font-mono text-[10px] text-[var(--muted-foreground)]">
                  [{idx}]
                </span>

                <div className="min-h-5 flex flex-wrap items-center justify-center gap-1">
                  {activePointers.map((p) => (
                    <motion.span
                      key={p}
                      layoutId={`ptr-${p}`}
                      className="rounded bg-[var(--primary)] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[var(--primary-foreground)]"
                    >
                      {p}
                    </motion.span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
