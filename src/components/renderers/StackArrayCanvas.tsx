import { AnimatePresence, motion } from 'motion/react';
import { Layers } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { StackAlgorithmStep } from '@/engine/trace/studioTypes';
import { cn } from '@/lib/utils';

interface StackArrayCanvasProps {
  step: StackAlgorithmStep;
}

export function StackArrayCanvas({ step }: StackArrayCanvasProps) {
  const reversedStack = [...step.stack].reverse();

  return (
    <div
      data-testid="stack-stage-canvas"
      className="flex h-full flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden canvas-grid-bg"
    >
      <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/90 px-4 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[var(--dsa-active)]" />
          <span className="text-xs font-semibold">Monotonic Decreasing Stack + Next Greater</span>
        </div>
        <Badge variant="memo">O(n) Amortized</Badge>
      </div>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-4 p-5 items-center">
        {/* Left: Input Array & Result Array */}
        <div className="md:col-span-7 space-y-5">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-2">
              Input Array (nums)
            </div>
            <div className="flex flex-wrap gap-2">
              {step.array.map((val, idx) => {
                const isActive = step.activeIndex === idx;
                const isPopped = step.poppedIndex === idx;
                const inStack = step.stack.some((s) => s.index === idx);
                return (
                  <motion.div
                    key={idx}
                    animate={{ scale: isActive ? 1.08 : 1 }}
                    className={cn(
                      'w-12 h-14 rounded-xl border-2 flex flex-col items-center justify-center font-mono transition-colors',
                      isActive
                        ? 'border-[var(--dsa-active)] bg-[var(--dsa-active)]/20 text-[var(--dsa-active)]'
                        : isPopped
                          ? 'border-[var(--dsa-base)] bg-[var(--dsa-base)]/20 text-[var(--dsa-base)]'
                          : inStack
                            ? 'border-[var(--dsa-memo)]/60 bg-[var(--dsa-memo)]/12 text-[var(--foreground)]'
                            : 'border-[var(--border)] bg-[var(--surface-elevated)]/50 text-[var(--muted-foreground)]'
                    )}
                  >
                    <span className="text-sm font-bold">{val}</span>
                    <span className="text-[9px] opacity-70">i={idx}</span>
                  </motion.div>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-2">
              Output Result (Next Greater Element)
            </div>
            <div className="flex flex-wrap gap-2">
              {step.result.map((val, idx) => {
                const resolved = val !== null && val !== -1;
                return (
                  <motion.div
                    key={idx}
                    animate={{ scale: step.poppedIndex === idx ? 1.1 : 1 }}
                    className={cn(
                      'w-12 h-12 rounded-xl border flex flex-col items-center justify-center font-mono text-xs transition-colors',
                      resolved
                        ? 'border-[var(--dsa-returned)] bg-[var(--dsa-returned)]/15 text-[var(--dsa-returned)] font-bold'
                        : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--muted-foreground)]'
                    )}
                  >
                    <span>{val}</span>
                    <span className="text-[9px] opacity-65">[{idx}]</span>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Live LIFO Stack Tower */}
        <div className="md:col-span-5 flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 p-3.5 h-64">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-2 flex items-center justify-between">
            <span>Stack (Top → Bottom)</span>
            <span className="font-mono">{step.stack.length} items</span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 flex flex-col justify-end">
            {reversedStack.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-[var(--border)] text-xs text-[var(--muted-foreground)]">
                Stack empty
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {reversedStack.map((item, pos) => (
                  <motion.div
                    key={`${item.index}-${item.value}`}
                    layout
                    initial={{ opacity: 0, y: -14, scale: 0.92 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, x: 24, scale: 0.9 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                    className={cn(
                      'flex items-center justify-between rounded-xl border px-3 py-2 font-mono text-xs',
                      pos === 0
                        ? 'border-[var(--dsa-active)] bg-[var(--dsa-active)]/15 text-[var(--foreground)] font-bold'
                        : 'border-[var(--border)] bg-[var(--surface-elevated)]/60'
                    )}
                  >
                    <span>idx {item.index}</span>
                    <span className="text-[var(--dsa-memo)]">val = {item.value}</span>
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
