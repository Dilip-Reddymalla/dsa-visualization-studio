import { useEffect, useMemo, useRef, useState } from 'react';
import { hierarchy, tree } from 'd3-hierarchy';
import { motion } from 'motion/react';
import { Crosshair, Maximize2, Minus, Plus, LocateFixed } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type {
  NodeVisualStatus,
  RecursionTraceStep,
  RecursionTreeNode,
} from '@/engine/trace/types';
import { cn } from '@/lib/utils';

interface HierarchyDatum {
  id: string;
  node: RecursionTreeNode;
  children: HierarchyDatum[];
}

interface PositionedNode {
  id: string;
  x: number;
  y: number;
  node: RecursionTreeNode;
}

interface PositionedEdge {
  id: string;
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
  label?: string;
  targetStatus: NodeVisualStatus;
}

const STATUS_STYLE: Record<
  NodeVisualStatus,
  { stroke: string; fill: string; badge: string; badgeText: string; text: string }
> = {
  active: {
    stroke: 'var(--dsa-active)',
    fill: 'color-mix(in srgb, var(--dsa-active) 18%, var(--surface))',
    badge: 'var(--dsa-active)',
    badgeText: 'var(--primary-foreground)',
    text: 'var(--foreground)',
  },
  waiting: {
    stroke: 'var(--dsa-waiting)',
    fill: 'var(--surface-elevated)',
    badge: 'var(--dsa-waiting)',
    badgeText: '#ffffff',
    text: 'var(--foreground)',
  },
  base: {
    stroke: 'var(--dsa-base)',
    fill: 'color-mix(in srgb, var(--dsa-base) 18%, var(--surface))',
    badge: 'var(--dsa-base)',
    badgeText: '#09111a',
    text: 'var(--foreground)',
  },
  memo: {
    stroke: 'var(--dsa-memo)',
    fill: 'color-mix(in srgb, var(--dsa-memo) 18%, var(--surface))',
    badge: 'var(--dsa-memo)',
    badgeText: '#09111a',
    text: 'var(--foreground)',
  },
  pruned: {
    stroke: 'var(--dsa-pruned)',
    fill: 'color-mix(in srgb, var(--dsa-pruned) 16%, var(--surface))',
    badge: 'var(--dsa-pruned)',
    badgeText: '#ffffff',
    text: 'var(--muted-foreground)',
  },
  returned: {
    stroke: 'var(--dsa-returned)',
    fill: 'color-mix(in srgb, var(--dsa-returned) 13%, var(--surface))',
    badge: 'var(--dsa-returned)',
    badgeText: '#09111a',
    text: 'var(--foreground)',
  },
};

interface RecursionTreeCanvasProps {
  step: RecursionTraceStep;
  autoFollow: boolean;
  onToggleAutoFollow: () => void;
  onSelectNode: (nodeId: string) => void;
}

export function RecursionTreeCanvas({
  step,
  autoFollow,
  onToggleAutoFollow,
  onSelectNode,
}: RecursionTreeCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({ width: 720, height: 460 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setViewport({ width: rect.width, height: rect.height });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { nodes, edges, bounds } = useMemo(() => {
    if (!step.rootNodeId || !step.nodes[step.rootNodeId]) {
      return {
        nodes: [] as PositionedNode[],
        edges: [] as PositionedEdge[],
        bounds: { minX: -100, maxX: 100, minY: 0, maxY: 100 },
      };
    }

    const buildHierarchy = (id: string): HierarchyDatum => {
      const node = step.nodes[id];
      return {
        id,
        node,
        children: (node.childrenIds ?? [])
          .filter((cid) => Boolean(step.nodes[cid]))
          .map(buildHierarchy),
      };
    };

    const root = hierarchy<HierarchyDatum>(buildHierarchy(step.rootNodeId));
    const layout = tree<HierarchyDatum>().nodeSize([165, 102]);
    const laidOut = layout(root);

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    const positionedNodes: PositionedNode[] = laidOut.descendants().map((d) => {
      if (d.x < minX) minX = d.x;
      if (d.x > maxX) maxX = d.x;
      if (d.y < minY) minY = d.y;
      if (d.y > maxY) maxY = d.y;
      return {
        id: d.data.id,
        x: d.x,
        y: d.y,
        node: d.data.node,
      };
    });

    const positionedEdges: PositionedEdge[] = laidOut.links().map((link) => ({
      id: `${link.source.data.id}->${link.target.data.id}`,
      sourceX: link.source.x,
      sourceY: link.source.y,
      targetX: link.target.x,
      targetY: link.target.y,
      label: link.target.data.node.edgeLabel,
      targetStatus: link.target.data.node.status,
    }));

    return {
      nodes: positionedNodes,
      edges: positionedEdges,
      bounds: { minX, maxX, minY, maxY },
    };
  }, [step.rootNodeId, step.nodes]);

  const fitToView = () => {
    const padX = 160;
    const padY = 120;
    const treeW = Math.max(220, bounds.maxX - bounds.minX + padX);
    const treeH = Math.max(180, bounds.maxY - bounds.minY + padY);
    const maxZoom = nodes.length <= 3 ? 1.45 : 1.15;
    const nextZoom = Math.max(
      0.32,
      Math.min(maxZoom, Math.min(viewport.width / treeW, viewport.height / treeH))
    );
    const centerX = (bounds.minX + bounds.maxX) / 2;
    const centerY = (bounds.minY + bounds.maxY) / 2;
    setZoom(nextZoom);
    setPan({
      x: viewport.width / 2 - centerX * nextZoom,
      y: viewport.height / 2 - centerY * nextZoom,
    });
  };

  // Auto-fit when root changes or at step 0, and smoothly center active node when autoFollow is on
  useEffect(() => {
    if (step.stepIndex <= 1) {
      fitToView();
      return;
    }
    if (!autoFollow || !step.activeNodeId) return;
    const active = nodes.find((n) => n.id === step.activeNodeId);
    if (!active) return;

    // Only pan if active node nears viewport edges
    const screenX = active.x * zoom + pan.x;
    const screenY = active.y * zoom + pan.y;
    const margin = 88;
    if (
      screenX < margin ||
      screenX > viewport.width - margin ||
      screenY < margin ||
      screenY > viewport.height - margin
    ) {
      setPan({
        x: viewport.width / 2 - active.x * zoom,
        y: viewport.height / 2 - active.y * zoom,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.stepIndex, step.rootNodeId, autoFollow]);

  // Initial fit on viewport mount
  useEffect(() => {
    fitToView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewport.width, viewport.height]);

  return (
    <div
      ref={containerRef}
      data-testid="recursion-tree-canvas"
      className="relative h-full w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] canvas-grid-bg select-none"
      onWheel={(e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.1 : 0.9;
        const nextZoom = Math.max(0.25, Math.min(2, zoom * factor));
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return;
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;
        setPan({
          x: cx - ((cx - pan.x) / zoom) * nextZoom,
          y: cy - ((cy - pan.y) / zoom) * nextZoom,
        });
        setZoom(nextZoom);
      }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('[data-tree-node="true"]')) return;
        setIsDragging(true);
        dragStartRef.current = {
          x: e.clientX,
          y: e.clientY,
          panX: pan.x,
          panY: pan.y,
        };
      }}
      onPointerMove={(e) => {
        if (!isDragging || !dragStartRef.current) return;
        setPan({
          x: dragStartRef.current.panX + (e.clientX - dragStartRef.current.x),
          y: dragStartRef.current.panY + (e.clientY - dragStartRef.current.y),
        });
      }}
      onPointerUp={() => {
        setIsDragging(false);
        dragStartRef.current = null;
      }}
      onPointerLeave={() => {
        setIsDragging(false);
        dragStartRef.current = null;
      }}
    >
      {/* Top-Left Title & Hint */}
      <div className="pointer-events-none absolute left-3.5 top-3 z-10 flex items-center gap-2">
        <div className="pointer-events-auto rounded-lg border border-[var(--border)] bg-[var(--surface)]/85 px-2.5 py-1 text-[11px] font-medium backdrop-blur-md flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[var(--dsa-active)] animate-pulse" />
          <span>Recursion Call Tree</span>
          <span className="text-[var(--muted-foreground)] font-normal hidden sm:inline">
            · Click any node to jump
          </span>
        </div>
      </div>

      {/* Top-Right Canvas Controls */}
      <div className="absolute right-3 top-3 z-10 flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)]/85 p-1 backdrop-blur-md shadow-sm">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={autoFollow ? 'default' : 'ghost'}
              size="icon-sm"
              onClick={onToggleAutoFollow}
              aria-label="Toggle auto-follow active node"
            >
              <LocateFixed className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Auto-follow active frame ({autoFollow ? 'On' : 'Off'})</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setZoom((z) => Math.min(2, z * 1.15))}
              aria-label="Zoom in"
            >
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Zoom in</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setZoom((z) => Math.max(0.25, z * 0.85))}
              aria-label="Zoom out"
            >
              <Minus className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Zoom out</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={fitToView}
              aria-label="Fit tree to view"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Fit tree to view</TooltipContent>
        </Tooltip>
      </div>

      {/* Interactive SVG Layer */}
      <svg
        className={cn('h-full w-full touch-none', isDragging ? 'cursor-grabbing' : 'cursor-grab')}
      >
        <defs>
          <marker
            id="arrow-down"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="var(--dsa-edge-active)" />
          </marker>
          <marker
            id="arrow-up"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="var(--dsa-edge-return)" />
          </marker>
        </defs>

        <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {/* Edges */}
          {edges.map((edge) => {
            const isActiveEdge = step.activeEdgeId === edge.id;
            const isReturning = isActiveEdge && step.edgeDirection === 'up';
            const midY = (edge.sourceY + edge.targetY) / 2;
            const d = isReturning
              ? `M ${edge.targetX} ${edge.targetY - 22} C ${edge.targetX} ${midY}, ${edge.sourceX} ${midY}, ${edge.sourceX} ${edge.sourceY + 22}`
              : `M ${edge.sourceX} ${edge.sourceY + 22} C ${edge.sourceX} ${midY}, ${edge.targetX} ${midY}, ${edge.targetX} ${edge.targetY - 22}`;

            const strokeColor = isReturning
              ? 'var(--dsa-edge-return)'
              : isActiveEdge
                ? 'var(--dsa-edge-active)'
                : edge.targetStatus === 'pruned'
                  ? 'color-mix(in srgb, var(--dsa-pruned) 45%, transparent)'
                  : 'var(--dsa-edge)';

            return (
              <g key={edge.id}>
                <motion.path
                  initial={{ pathLength: 0, opacity: 0.2 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                  d={d}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={isActiveEdge ? 2.5 : 1.5}
                  strokeDasharray={edge.targetStatus === 'pruned' ? '4 4' : undefined}
                  markerEnd={
                    isActiveEdge
                      ? isReturning
                        ? 'url(#arrow-up)'
                        : 'url(#arrow-down)'
                      : undefined
                  }
                />
                {edge.label && (
                  <g
                    transform={`translate(${(edge.sourceX + edge.targetX) / 2}, ${midY})`}
                  >
                    <rect
                      x={-22}
                      y={-9}
                      width={44}
                      height={18}
                      rx={6}
                      fill="var(--surface)"
                      stroke="var(--border)"
                      strokeWidth={1}
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={10}
                      fontFamily="JetBrains Mono, monospace"
                      fill="var(--muted-foreground)"
                    >
                      {edge.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Nodes */}
          {nodes.map(({ id, x, y, node }) => {
            const isCurrent = step.activeNodeId === id;
            const style = STATUS_STYLE[node.status];
            const displayLabel =
              node.label.length > 26 ? `${node.label.slice(0, 25)}…` : node.label;
            const boxWidth = Math.max(112, Math.min(232, displayLabel.length * 7.8 + 26));

            return (
              <motion.g
                key={id}
                data-tree-node="true"
                data-node-id={id}
                initial={{ opacity: 0, scale: 0.72 }}
                animate={{
                  opacity: 1,
                  scale: isCurrent ? 1.07 : 1,
                  x,
                  y,
                }}
                transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                onClick={() => onSelectNode(id)}
                className="cursor-pointer"
              >
                <title>{node.label}</title>
                {/* Halo pulse for active node */}
                {isCurrent && (
                  <rect
                    x={-boxWidth / 2 - 5}
                    y={-25}
                    width={boxWidth + 10}
                    height={50}
                    rx={15}
                    fill="none"
                    stroke="var(--dsa-active)"
                    strokeWidth={1.5}
                    strokeOpacity={0.45}
                  />
                )}

                <rect
                  x={-boxWidth / 2}
                  y={-20}
                  width={boxWidth}
                  height={40}
                  rx={11}
                  fill={style.fill}
                  stroke={style.stroke}
                  strokeWidth={isCurrent ? 2.2 : 1.4}
                />

                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  y={node.returnValue !== undefined ? -4 : 0}
                  fontSize={11.5}
                  fontWeight={600}
                  fontFamily="JetBrains Mono, monospace"
                  fill={style.text}
                >
                  {displayLabel}
                </text>

                {/* Return value or status badge */}
                {node.returnValue !== undefined && (
                  <g transform="translate(0, 14)">
                    <rect
                      x={-28}
                      y={-7}
                      width={56}
                      height={15}
                      rx={7.5}
                      fill={style.badge}
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={9.5}
                      fontWeight={700}
                      fontFamily="JetBrains Mono, monospace"
                      fill={style.badgeText}
                    >
                      {node.status === 'memo'
                        ? `MEMO ${node.returnValue}`
                        : node.status === 'pruned'
                          ? 'PRUNED'
                          : `=> ${node.returnValue}`}
                    </text>
                  </g>
                )}
              </motion.g>
            );
          })}
        </g>
      </svg>

      {/* Bottom-Left Semantic Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)]/85 px-2.5 py-1.5 text-[10px] backdrop-blur-md">
        {[
          { label: 'Active', color: 'var(--dsa-active)' },
          { label: 'Waiting', color: 'var(--dsa-waiting)' },
          { label: 'Base', color: 'var(--dsa-base)' },
          { label: 'Memo Hit', color: 'var(--dsa-memo)' },
          { label: 'Returned', color: 'var(--dsa-returned)' },
          { label: 'Pruned', color: 'var(--dsa-pruned)' },
        ].map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1 text-[var(--muted-foreground)]">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: item.color }}
            />
            {item.label}
          </span>
        ))}
        <span className="hidden md:inline-flex items-center gap-1 text-[var(--muted-foreground)] border-l border-[var(--border)] pl-2">
          <Crosshair className="h-3 w-3" /> {Math.round(zoom * 100)}%
        </span>
      </div>
    </div>
  );
}
