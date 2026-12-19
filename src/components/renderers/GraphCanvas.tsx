import { motion } from 'motion/react';
import { Network } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { GraphAlgorithmStep } from '@/engine/trace/studioTypes';

interface GraphCanvasProps {
  step: GraphAlgorithmStep;
}

export function GraphCanvas({ step }: GraphCanvasProps) {
  const nodeMap = Object.fromEntries(step.graphNodes.map((n) => [n.id, n]));

  return (
    <div
      data-testid="graph-stage-canvas"
      className="flex h-full flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden canvas-grid-bg"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)]/90 px-4 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Network className="h-4 w-4 text-[var(--dsa-active)]" />
          <span className="text-xs font-semibold">Graph BFS Wavefront</span>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[11px]">
          <span className="text-[var(--muted-foreground)]">Queue:</span>
          {step.queue.length === 0 ? (
            <Badge variant="muted">empty</Badge>
          ) : (
            step.queue.map((q, i) => (
              <Badge key={`${q}-${i}`} variant="active">
                {q}
              </Badge>
            ))
          )}
        </div>
      </div>

      <div className="flex-1 min-h-[260px]">
        <svg viewBox="20 15 570 280" className="h-full w-full">
          {step.graphEdges.map((edge) => {
            const from = nodeMap[edge.from];
            const to = nodeMap[edge.to];
            if (!from || !to) return null;
            const isActive = step.activeEdgeId === edge.id;
            const isTreeEdge =
              step.parentMap[edge.to] === edge.from || step.parentMap[edge.from] === edge.to;

            return (
              <line
                key={edge.id}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={
                  isActive
                    ? 'var(--dsa-active)'
                    : isTreeEdge
                      ? 'var(--dsa-returned)'
                      : 'var(--dsa-edge)'
                }
                strokeWidth={isActive ? 3.2 : isTreeEdge ? 2.2 : 1.5}
              />
            );
          })}

          {step.graphNodes.map((node) => {
            const isActive = step.activeNodeId === node.id;
            const inQueue = step.queue.includes(node.id);
            const isVisited = step.visited.includes(node.id);
            const dist = step.distances[node.id];

            return (
              <motion.g
                key={node.id}
                animate={{ scale: isActive ? 1.12 : 1 }}
                transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                style={{ transformOrigin: `${node.x}px ${node.y}px` }}
              >
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={24}
                  fill={
                    isActive
                      ? 'color-mix(in srgb, var(--dsa-active) 25%, var(--surface))'
                      : inQueue
                        ? 'color-mix(in srgb, var(--dsa-base) 22%, var(--surface))'
                        : isVisited
                          ? 'color-mix(in srgb, var(--dsa-returned) 20%, var(--surface))'
                          : 'var(--surface-elevated)'
                  }
                  stroke={
                    isActive
                      ? 'var(--dsa-active)'
                      : inQueue
                        ? 'var(--dsa-base)'
                        : isVisited
                          ? 'var(--dsa-returned)'
                          : 'var(--border-strong)'
                  }
                  strokeWidth={isActive ? 2.6 : 1.6}
                />
                <text
                  x={node.x}
                  y={node.y - 3}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={13}
                  fontWeight={700}
                  fontFamily="JetBrains Mono, monospace"
                  fill="var(--foreground)"
                >
                  {node.label}
                </text>
                <text
                  x={node.x}
                  y={node.y + 12}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={9.5}
                  fontFamily="JetBrains Mono, monospace"
                  fill="var(--muted-foreground)"
                >
                  d={dist === null ? '∞' : dist}
                </text>
              </motion.g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
