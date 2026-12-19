import { motion } from 'motion/react';
import { Database, Disc, Grid3X3, ListTree, SplitSquareHorizontal, Calculator } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { AuxState } from '@/engine/trace/types';
import { cn } from '@/lib/utils';

interface AuxStagePanelProps {
  aux: AuxState;
}

export function AuxStagePanel({ aux }: AuxStagePanelProps) {
  return (
    <div
      data-testid="aux-stage-panel"
      className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] shrink-0"
    >
      {aux.type === 'memo' && (
        <>
          <div className="flex items-center justify-between border-b border-[var(--border)] px-3.5 py-2.5 bg-[var(--surface-subtle)]">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[var(--dsa-memo)]" />
              <span className="text-xs font-semibold">
                {aux.memoized ? 'Memoization Cache' : 'Subproblem Mode (Naive)'}
              </span>
            </div>
            {aux.memoized ? (
              <Badge variant="memo">
                {Object.keys(aux.cache).length} cached
              </Badge>
            ) : (
              <Badge variant="base">No cache — full recompute</Badge>
            )}
          </div>
          <div className="p-3">
            {!aux.memoized ? (
              <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
                Toggle <span className="text-[var(--foreground)] font-medium">Memoize</span> in the top bar to cache each <code className="text-[var(--dsa-memo)]">fib(k)</code> result and watch duplicate subtrees turn into O(1) cache hits.
              </p>
            ) : Object.keys(aux.cache).length === 0 ? (
              <div className="text-xs text-[var(--muted-foreground)] py-2">
                Cache empty — waiting for first subtree to finish…
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(aux.cache).map(([k, v]) => {
                  const isHit = aux.lastHitKey === k;
                  return (
                    <motion.div
                      key={k}
                      initial={{ scale: 0.85, opacity: 0 }}
                      animate={{ scale: isHit ? 1.08 : 1, opacity: 1 }}
                      className={cn(
                        'rounded-lg border px-2.5 py-1 font-mono text-xs flex items-center gap-1.5',
                        isHit
                          ? 'border-[var(--dsa-memo)] bg-[var(--dsa-memo)]/20 text-[var(--dsa-memo)] font-bold'
                          : 'border-[var(--border)] bg-[var(--surface-elevated)]/60'
                      )}
                    >
                      <span className="text-[var(--muted-foreground)]">memo[{k}]</span>
                      <span>=</span>
                      <span>{v}</span>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {aux.type === 'hanoi' && (
        <>
          <div className="flex items-center justify-between border-b border-[var(--border)] px-3.5 py-2.5 bg-[var(--surface-subtle)]">
            <div className="flex items-center gap-2">
              <Disc className="h-4 w-4 text-[var(--dsa-base)]" />
              <span className="text-xs font-semibold">3-Peg Disk Stage</span>
            </div>
            {aux.lastMove ? (
              <Badge variant="active">
                Disk {aux.lastMove.disk}: {aux.lastMove.from} → {aux.lastMove.to}
              </Badge>
            ) : (
              <Badge variant="muted">{aux.n} Disks</Badge>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 sm:gap-3 p-2.5 sm:p-3.5">
            {(['A', 'B', 'C'] as const).map((peg) => {
              const stack = aux.pegs[peg];
              return (
                <div
                  key={peg}
                  className="relative flex flex-col items-center justify-end h-28 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] pt-3 pb-2 px-2"
                >
                  {/* Vertical Peg Rod */}
                  <div className="absolute bottom-6 top-3 w-1 rounded-full bg-[var(--border-strong)]" />
                  <div className="relative z-10 flex flex-col-reverse items-center gap-1 w-full mb-1">
                    {stack.map((disk) => {
                      const widthPct = 35 + (disk / aux.n) * 58;
                      const isJustMoved = aux.lastMove?.disk === disk && aux.lastMove?.to === peg;
                      return (
                        <motion.div
                          key={disk}
                          layoutId={`hanoi-disk-${disk}`}
                          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                          style={{ width: `${widthPct}%` }}
                          className={cn(
                            'h-4 rounded-md border text-[10px] font-mono font-bold flex items-center justify-center shadow-sm',
                            isJustMoved
                              ? 'bg-[var(--dsa-active)] text-[var(--primary-foreground)] border-[var(--dsa-active)]'
                              : 'bg-[var(--dsa-base)]/25 text-[var(--foreground)] border-[var(--dsa-base)]/60'
                          )}
                        >
                          {disk}
                        </motion.div>
                      );
                    })}
                  </div>
                  <div className="relative z-10 w-full border-t-2 border-[var(--border-strong)] pt-1 text-center font-mono text-[11px] font-semibold text-[var(--muted-foreground)]">
                    Peg {peg}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {aux.type === 'subsets' && (
        <>
          <div className="flex items-center justify-between border-b border-[var(--border)] px-3.5 py-2.5 bg-[var(--surface-subtle)]">
            <div className="flex items-center gap-2">
              <ListTree className="h-4 w-4 text-[var(--dsa-active)]" />
              <span className="text-xs font-semibold">Path & Collected Subsets</span>
            </div>
            <Badge variant="returned">
              {aux.results.length} / {Math.pow(2, aux.nums.length)}
            </Badge>
          </div>
          <div className="p-3 space-y-2.5">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[var(--muted-foreground)] font-medium">Current path:</span>
              <div className="flex items-center gap-1 min-h-6">
                {aux.current.length === 0 ? (
                  <span className="font-mono text-[var(--muted-foreground)]">[]</span>
                ) : (
                  aux.current.map((val, idx) => (
                    <motion.span
                      key={`${idx}-${val}`}
                      initial={{ scale: 0.7, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="rounded-md bg-[var(--dsa-active)]/20 border border-[var(--dsa-active)]/40 px-2 py-0.5 font-mono text-xs font-semibold text-[var(--dsa-active)]"
                    >
                      {val}
                    </motion.span>
                  ))
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {aux.results.map((subset, i) => (
                <motion.span
                  key={i}
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="rounded-md border border-[var(--dsa-returned)]/35 bg-[var(--dsa-returned)]/12 px-2 py-0.5 font-mono text-[11px] text-[var(--dsa-returned)]"
                >
                  [{subset.join(',')}]
                </motion.span>
              ))}
            </div>
          </div>
        </>
      )}

      {aux.type === 'mergeSort' && (
        <>
          <div className="flex items-center justify-between border-b border-[var(--border)] px-3.5 py-2.5 bg-[var(--surface-subtle)]">
            <div className="flex items-center gap-2">
              <SplitSquareHorizontal className="h-4 w-4 text-[var(--dsa-active)]" />
              <span className="text-xs font-semibold">Array Split & Merge Stage</span>
            </div>
            {aux.activeRange && (
              <Badge variant="active">
                [{aux.activeRange[0]}..{aux.activeRange[1]}]
              </Badge>
            )}
          </div>
          <div className="p-3 sm:p-3.5 overflow-x-auto">
            <div className="flex items-end justify-center gap-1.5 h-24 min-w-max sm:min-w-0">
              {aux.array.map((val, idx) => {
                const inMerged =
                  aux.mergedRange && idx >= aux.mergedRange[0] && idx <= aux.mergedRange[1];
                const inLeft =
                  aux.leftRange && idx >= aux.leftRange[0] && idx <= aux.leftRange[1];
                const inRight =
                  aux.rightRange && idx >= aux.rightRange[0] && idx <= aux.rightRange[1];
                const inActive =
                  aux.activeRange && idx >= aux.activeRange[0] && idx <= aux.activeRange[1];

                const maxVal = Math.max(...aux.array, 1);
                const heightPct = 28 + (val / maxVal) * 72;

                return (
                  <motion.div
                    key={idx}
                    layout
                    transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                    className="flex flex-col items-center justify-end flex-1 max-w-11 h-full gap-1"
                  >
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={cn(
                        'w-full rounded-t-md border flex items-end justify-center pb-1 font-mono text-[11px] font-bold transition-colors',
                        inMerged
                          ? 'bg-[var(--dsa-returned)]/25 border-[var(--dsa-returned)] text-[var(--dsa-returned)]'
                          : inLeft
                            ? 'bg-[var(--dsa-active)]/22 border-[var(--dsa-active)] text-[var(--dsa-active)]'
                            : inRight
                              ? 'bg-[var(--dsa-base)]/22 border-[var(--dsa-base)] text-[var(--dsa-base)]'
                              : inActive
                                ? 'bg-[var(--surface-elevated)] border-[var(--border-strong)]'
                                : 'bg-[var(--surface-subtle)] border-[var(--border)] text-[var(--muted-foreground)] opacity-55'
                      )}
                    >
                      {val}
                    </div>
                    <span className="font-mono text-[9px] text-[var(--muted-foreground)]">
                      {idx}
                    </span>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {aux.type === 'nQueens' && (
        <>
          <div className="flex items-center justify-between border-b border-[var(--border)] px-3.5 py-2.5 bg-[var(--surface-subtle)]">
            <div className="flex items-center gap-2">
              <Grid3X3 className="h-4 w-4 text-[var(--dsa-pruned)]" />
              <span className="text-xs font-semibold">{aux.n}×{aux.n} Chessboard</span>
            </div>
            <Badge variant="returned">{aux.solutions.length} solution(s)</Badge>
          </div>
          <div className="p-4 flex items-center justify-center overflow-x-auto">
            <div
              data-testid="nqueens-board"
              className="grid gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-2.5"
              style={{
                gridTemplateColumns: `repeat(${aux.n}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: aux.n * aux.n }, (_, cellIdx) => {
                const r = Math.floor(cellIdx / aux.n);
                const c = cellIdx % aux.n;
                const hasQueen = aux.board[r] === c;
                const isProbe = aux.probeRow === r && aux.probeCol === c;
                const isConflictSource =
                  aux.conflictCell && aux.conflictCell[0] === r && aux.conflictCell[1] === c;
                const isDarkSquare = (r + c) % 2 === 1;

                return (
                  <div
                    key={cellIdx}
                    className={cn(
                      'h-9 w-9 rounded-md flex items-center justify-center text-base font-bold border transition-colors',
                      isProbe && aux.conflictCell
                        ? 'bg-[var(--dsa-pruned)]/25 border-[var(--dsa-pruned)] text-[var(--dsa-pruned)]'
                        : isConflictSource
                          ? 'bg-[var(--dsa-base)]/25 border-[var(--dsa-base)] text-[var(--dsa-base)]'
                          : isProbe
                            ? 'bg-[var(--dsa-active)]/20 border-[var(--dsa-active)]'
                            : isDarkSquare
                              ? 'bg-[var(--surface-elevated)]/70 border-transparent'
                              : 'bg-[var(--surface)] border-[var(--border)]'
                    )}
                  >
                    {hasQueen ? (
                      <motion.span
                        initial={{ scale: 0.5 }}
                        animate={{ scale: 1 }}
                        className="text-[var(--dsa-returned)]"
                      >
                        ♛
                      </motion.span>
                    ) : isProbe && aux.conflictCell ? (
                      <span className="text-xs">✕</span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {aux.type === 'linear' && (
        <>
          <div className="flex items-center justify-between border-b border-[var(--border)] px-3.5 py-2.5 bg-[var(--surface-subtle)]">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-[var(--dsa-base)]" />
              <span className="text-xs font-semibold">Deferred Expression Chain</span>
            </div>
          </div>
          <div className="p-3.5 font-mono text-xs text-[var(--dsa-active)] break-all">
            {aux.expressionChain}
          </div>
        </>
      )}
    </div>
  );
}
