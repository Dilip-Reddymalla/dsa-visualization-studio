import { useState } from 'react';
import { motion } from 'motion/react';
import { RotateCw, Sparkles, Clock, Layers, Lightbulb } from 'lucide-react';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { RecursionAlgorithmDef } from '@/engine/trace/types';

interface ConceptFlipModalProps {
  algorithm: RecursionAlgorithmDef;
  memoized?: boolean;
}

/**
 * 3D Product Flip micro-effect:
 * Front shows Recurrence Relation & Complexity; Back reveals Key Insight & Real-World Uses.
 */
export function ConceptFlipModal({ algorithm, memoized }: ConceptFlipModalProps) {
  const [flipped, setFlipped] = useState(false);

  return (
    <Dialog onOpenChange={(open) => !open && setFlipped(false)}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm" className="gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[var(--dsa-base)]" />
          <span className="hidden sm:inline">Complexity Card</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-transparent border-0 shadow-none p-0 max-w-lg overflow-visible">
        <div
          className="relative w-full h-[410px] sm:h-[360px] cursor-pointer"
          style={{ perspective: '1200px' }}
          onClick={() => setFlipped((f) => !f)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setFlipped((f) => !f);
            }
          }}
        >
          <motion.div
            animate={{ rotateY: flipped ? 180 : 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            style={{ transformStyle: 'preserve-3d' }}
            className="relative w-full h-full"
          >
            {/* FRONT FACE */}
            <div
              style={{ backfaceVisibility: 'hidden' }}
              className="absolute inset-0 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-6 shadow-2xl flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <Badge variant="active">{algorithm.category}</Badge>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--muted-foreground)]">
                    <RotateCw className="h-3 w-3" /> Click to flip
                  </span>
                </div>
                <h3 className="mt-3 font-display text-xl font-semibold">
                  {algorithm.title}
                </h3>
                <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                  {algorithm.tagline}
                </p>

                <div className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3.5">
                  <div className="text-[11px] uppercase tracking-wider text-[var(--muted-foreground)]">
                    Recurrence Relation
                  </div>
                  <div className="mt-1 font-mono text-sm font-semibold text-[var(--dsa-active)]">
                    {algorithm.recurrence}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted-foreground)]">
                    <Clock className="h-3.5 w-3.5 text-[var(--dsa-base)]" />
                    Time Complexity
                  </div>
                  <div className="mt-1 font-mono text-sm font-semibold">
                    {memoized && algorithm.timeComplexityMemo
                      ? `${algorithm.timeComplexityMemo} (Memo)`
                      : algorithm.timeComplexity}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted-foreground)]">
                    <Layers className="h-3.5 w-3.5 text-[var(--dsa-memo)]" />
                    Space Complexity
                  </div>
                  <div className="mt-1 font-mono text-sm font-semibold">
                    {algorithm.spaceComplexity}
                  </div>
                </div>
              </div>
            </div>

            {/* BACK FACE */}
            <div
              style={{
                backfaceVisibility: 'hidden',
                transform: 'rotateY(180deg)',
              }}
              className="absolute inset-0 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-6 shadow-2xl flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <Badge variant="memo">Intuition & Applications</Badge>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--muted-foreground)]">
                    <RotateCw className="h-3 w-3" /> Flip back
                  </span>
                </div>

                <div className="mt-4 rounded-xl border border-[var(--dsa-base)]/30 bg-[var(--dsa-base)]/10 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--dsa-base)]">
                    <Lightbulb className="h-3.5 w-3.5" /> Key Insight
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--foreground)]">
                    {algorithm.keyInsight}
                  </p>
                </div>

                <div className="mt-4">
                  <div className="text-[11px] uppercase tracking-wider text-[var(--muted-foreground)] mb-2">
                    Where This Appears
                  </div>
                  <ul className="space-y-1.5">
                    {algorithm.realWorldUses.map((use) => (
                      <li
                        key={use}
                        className="flex items-start gap-2 text-xs text-[var(--foreground)]/90"
                      >
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[var(--dsa-active)] shrink-0" />
                        <span>{use}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="text-[11px] text-[var(--muted-foreground)] text-right">
                Press Space or Click card to flip
              </div>
            </div>
          </motion.div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
