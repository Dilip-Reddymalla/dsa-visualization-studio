import { useMemo } from 'react';
import { hierarchy, tree } from 'd3-hierarchy';
import { motion } from 'motion/react';
import { GitBranch } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { BstAlgorithmStep, BstNodeSnapshot } from '@/engine/trace/studioTypes';
import { cn } from '@/lib/utils';

interface BstDatum {
  id: string;
  value: number;
  side?: 'L' | 'R';
  children: BstDatum[];
}

interface BstCanvasProps {
  step: BstAlgorithmStep;
}

export function BstCanvas({ step }: BstCanvasProps) {
  const { nodes, edges } = useMemo(() => {
    if (!step.rootId || !step.nodes[step.rootId]) {
      return { nodes: [], edges: [] };
    }

    const build = (id: string, side?: 'L' | 'R'): BstDatum => {
      const n: BstNodeSnapshot = step.nodes[id];
      const children: BstDatum[] = [];
      if (n.leftId && step.nodes[n.leftId]) children.push(build(n.leftId, 'L'));
      if (n.rightId && step.nodes[n.rightId]) children.push(build(n.rightId, 'R'));
      return { id, value: n.value, side, children };
    };

    const root = hierarchy<BstDatum>(build(step.rootId));
    const layout = tree<BstDatum>().nodeSize([84, 72]);
    const laidOut = layout(root);

    return {
      nodes: laidOut.descendants().map((d) => ({
        id: d.data.id,
        value: d.data.value,
        x: d.x,
        y: d.y,
      })),
      edges: laidOut.links().map((l) => ({
        id: `${l.source.data.id}->${l.target.data.id}`,
        sx: l.source.x,
        sy: l.source.y,
        tx: l.target.x,
        ty: l.target.y,
        side: l.target.data.side,
        targetId: l.target.data.id,
      })),
    };
  }, [step.rootId, step.nodes]);

  return (
    <div
      data-testid="bst-stage-canvas"
      className="flex h-full flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden canvas-grid-bg"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)]/90 px-4 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-[var(--dsa-active)]" />
          <span className="text-xs font-semibold">Binary Search Tree</span>
        </div>

        {/* Operation Queue Strip */}
        <div className="flex flex-wrap items-center gap-1">
          {step.pendingOps.map((op, i) => {
            const isCurr = i === step.currentOpIndex;
            const isDone = i < step.currentOpIndex;
            return (
              <Badge
                key={i}
                variant={isCurr ? 'active' : isDone ? 'returned' : 'muted'}
                className={cn('text-[10px]', !isCurr && !isDone && 'opacity-50')}
              >
                {op.type === 'insert' ? `+${op.value}` : `?${op.value}`}
              </Badge>
            );
          })}
        </div>
      </div>

      <div className="flex-1 min-h-[280px]">
        <svg viewBox="-260 -40 520 320" className="h-full w-full">
          {edges.map((e) => {
            const onPath = step.visitedIds.includes(e.targetId);
            return (
              <g key={e.id}>
                <line
                  x1={e.sx}
                  y1={e.sy}
                  x2={e.tx}
                  y2={e.ty}
                  stroke={onPath ? 'var(--dsa-active)' : 'var(--dsa-edge)'}
                  strokeWidth={onPath ? 2.4 : 1.5}
                />
                <text
                  x={(e.sx + e.tx) / 2 + (e.side === 'L' ? -10 : 10)}
                  y={(e.sy + e.ty) / 2}
                  textAnchor="middle"
                  fontSize={9}
                  fontFamily="JetBrains Mono, monospace"
                  fill="var(--muted-foreground)"
                >
                  {e.side}
                </text>
              </g>
            );
          })}

          {nodes.map((n) => {
            const isActive = step.activeNodeId === n.id;
            const isNew = step.highlightedNewId === n.id;
            const isVisited = step.visitedIds.includes(n.id);

            return (
              <motion.g
                key={n.id}
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: isActive ? 1.12 : 1, opacity: 1, x: n.x, y: n.y }}
                transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              >
                <circle
                  r={21}
                  fill={
                    isNew
                      ? 'color-mix(in srgb, var(--dsa-returned) 24%, var(--surface))'
                      : isActive
                        ? 'color-mix(in srgb, var(--dsa-active) 24%, var(--surface))'
                        : isVisited
                          ? 'color-mix(in srgb, var(--dsa-base) 18%, var(--surface))'
                          : 'var(--surface-elevated)'
                  }
                  stroke={
                    isNew
                      ? 'var(--dsa-returned)'
                      : isActive
                        ? 'var(--dsa-active)'
                        : isVisited
                          ? 'var(--dsa-base)'
                          : 'var(--border-strong)'
                  }
                  strokeWidth={isActive || isNew ? 2.4 : 1.5}
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={12}
                  fontWeight={700}
                  fontFamily="JetBrains Mono, monospace"
                  fill="var(--foreground)"
                >
                  {n.value}
                </text>
              </motion.g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
