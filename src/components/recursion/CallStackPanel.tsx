import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpenCheck,
  CheckCircle2,
  CornerUpLeft,
  Layers,
  Pause,
  Play,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { CallStackFrame, RecursionTreeNode } from '@/engine/trace/types';
import { classifyReturnValue } from '@/lib/returnStyle';
import { cn } from '@/lib/utils';

interface CallStackPanelProps {
  frames: CallStackFrame[];
  peakDepth: number;
  nodes?: Record<string, RecursionTreeNode>;
  isCompleted?: boolean;
  onSelectNode: (nodeId: string) => void;
}

export function CallStackPanel({
  frames,
  peakDepth,
  nodes,
  isCompleted = false,
  onSelectNode,
}: CallStackPanelProps) {
  // Display LIFO with top-of-stack at the top
  const reversed = [...frames].reverse();

  // When execution unwinds/completes, preserve all call frames in LIFO order for study
  const studyNodes =
    reversed.length === 0 && nodes
      ? Object.values(nodes).sort((a, b) => b.spawnStep - a.spawnStep)
      : [];
  const showStudyView = reversed.length === 0 && studyNodes.length > 0;

  return (
    <div
      data-testid="call-stack-panel"
      className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden"
    >
      <div className="flex items-center justify-between border-b border-[var(--border)] px-3.5 py-2.5 bg-[var(--surface-subtle)]">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[var(--dsa-memo)]" />
          <span className="text-xs font-semibold">LIFO Call Stack</span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-mono">
          {showStudyView ? (
            <Badge variant="returned" className="text-[10px]">
              <BookOpenCheck className="h-2.5 w-2.5" /> Study · {studyNodes.length} frames
            </Badge>
          ) : (
            <Badge variant="muted">Depth {frames.length}</Badge>
          )}
          <Badge variant="muted">Peak {peakDepth}</Badge>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5 max-h-[340px] min-h-[150px]">
        {showStudyView ? (
          <>
            <div
              data-testid="call-stack-study-banner"
              className="flex items-center justify-between gap-2 rounded-lg border border-[var(--dsa-returned)]/35 bg-[var(--dsa-returned)]/10 px-2.5 py-1.5 text-[11px] text-[var(--foreground)]"
            >
              <span className="inline-flex items-center gap-1.5 font-medium">
                <BookOpenCheck className="h-3.5 w-3.5 text-[var(--dsa-returned)] shrink-0" />
                {isCompleted ? 'Execution complete' : 'Stack unwound'} — preserved LIFO call history for study
              </span>
              <span className="font-mono text-[10px] text-[var(--muted-foreground)] shrink-0">
                Click frame to inspect
              </span>
            </div>

            {studyNodes.map((node) => {
              const retMeta = classifyReturnValue(
                node.status,
                node.returnValue ?? 'void'
              )!;
              return (
                <button
                  key={node.id}
                  type="button"
                  data-testid="call-stack-study-frame"
                  onClick={() => onSelectNode(node.id)}
                  className="w-full text-left rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/45 hover:border-[var(--primary)]/50 hover:bg-[var(--surface-elevated)]/80 px-3 py-2 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[10px] text-[var(--muted-foreground)]">
                        #{node.depth}
                      </span>
                      <span className="font-mono text-xs font-semibold truncate">
                        {node.label}
                      </span>
                    </div>

                    {node.status === 'pruned' ? (
                      <Badge
                        variant="pruned"
                        data-return-kind="pruned"
                        className="text-[10px] shrink-0"
                      >
                        <XCircle className="h-2.5 w-2.5" /> Pruned
                      </Badge>
                    ) : node.status === 'memo' ? (
                      <Badge
                        variant="memo"
                        data-return-kind="memo"
                        className="text-[10px] shrink-0"
                      >
                        <Sparkles className="h-2.5 w-2.5" /> {retMeta.compactText}
                      </Badge>
                    ) : (
                      <Badge
                        variant="default"
                        data-return-kind={retMeta.kind}
                        style={retMeta.badgeStyle}
                        className="text-[10px] shrink-0"
                      >
                        {node.status === 'base' ? (
                          <CheckCircle2 className="h-2.5 w-2.5" />
                        ) : (
                          <CornerUpLeft className="h-2.5 w-2.5" />
                        )}
                        {node.status === 'base' ? `Base ${retMeta.compactText}` : retMeta.compactText}
                      </Badge>
                    )}
                  </div>

                  {Object.keys(node.vars).length > 0 && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                      {Object.entries(node.vars).map(([k, v]) => (
                        <span
                          key={k}
                          className="rounded bg-[var(--surface)]/80 px-1.5 py-0.5 font-mono text-[10px] text-[var(--muted-foreground)] border border-[var(--border)]"
                        >
                          {k}:{' '}
                          <span className="text-[var(--foreground)] font-medium">
                            {String(v)}
                          </span>
                        </span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </>
        ) : reversed.length === 0 ? (
          <div className="flex h-full min-h-[100px] items-center justify-center rounded-xl border border-dashed border-[var(--border)] text-xs text-[var(--muted-foreground)]">
            No call frames recorded yet
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {reversed.map((frame, visualIdx) => {
              const isTop = visualIdx === 0;
              return (
                <motion.button
                  key={frame.frameId}
                  type="button"
                  layout
                  initial={{ opacity: 0, y: -12, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, x: 24, scale: 0.94 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                  onClick={() => onSelectNode(frame.nodeId)}
                  className={cn(
                    'w-full text-left rounded-xl border px-3 py-2 transition-colors cursor-pointer',
                    isTop
                      ? 'border-[var(--dsa-active)]/50 bg-[var(--dsa-active)]/10 shadow-sm'
                      : 'border-[var(--border)] bg-[var(--surface-elevated)]/45 hover:border-[var(--border-strong)]'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[10px] text-[var(--muted-foreground)]">
                        #{frame.depth}
                      </span>
                      <span className="font-mono text-xs font-semibold truncate">
                        {frame.label}
                      </span>
                    </div>

                    {frame.status === 'running' ? (
                      <Badge variant="active" className="text-[10px] shrink-0">
                        <Play className="h-2.5 w-2.5" /> L{frame.line}
                      </Badge>
                    ) : frame.status === 'returning' ? (
                      <Badge variant="returned" className="text-[10px] shrink-0">
                        <CornerUpLeft className="h-2.5 w-2.5" /> Return
                      </Badge>
                    ) : (
                      <Badge variant="muted" className="text-[10px] shrink-0">
                        <Pause className="h-2.5 w-2.5" /> Wait
                      </Badge>
                    )}
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    {Object.entries(frame.vars).map(([k, v]) => (
                      <span
                        key={k}
                        className="rounded bg-[var(--surface)]/80 px-1.5 py-0.5 font-mono text-[10px] text-[var(--muted-foreground)] border border-[var(--border)]"
                      >
                        {k}:{' '}
                        <span className="text-[var(--foreground)] font-medium">
                          {String(v)}
                        </span>
                      </span>
                    ))}
                  </div>
                </motion.button>
              );
            })}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
