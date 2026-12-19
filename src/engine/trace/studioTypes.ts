import type { CodeLanguage, RecursionTraceStep } from '@/engine/trace/types';

export interface GenericTraceMetrics {
  items: Array<{ label: string; value: number; tone?: 'active' | 'base' | 'memo' | 'returned' | 'pruned' }>;
}

export interface ArrayAlgorithmStep {
  kind: 'array';
  stepIndex: number;
  op: string;
  line: number;
  message: string;
  expressionEval?: string;
  locals: Record<string, string | number | boolean>;
  array: number[];
  pointers: Record<string, number>; // e.g. { low: 0, mid: 2, high: 5 } or { pivot: 5, i: 1, j: 3 }
  comparing: number[];
  swapping: number[];
  sorted: number[];
  discarded: number[];
  foundIndex?: number | null;
  metrics: GenericTraceMetrics;
}

export interface StackAlgorithmStep {
  kind: 'stack';
  stepIndex: number;
  op: string;
  line: number;
  message: string;
  expressionEval?: string;
  locals: Record<string, string | number | boolean>;
  array: number[];
  activeIndex: number;
  stack: Array<{ index: number; value: number }>;
  result: Array<number | null>;
  poppedIndex?: number | null;
  metrics: GenericTraceMetrics;
}

export interface BstNodeSnapshot {
  id: string;
  value: number;
  leftId: string | null;
  rightId: string | null;
}

export interface BstAlgorithmStep {
  kind: 'bst';
  stepIndex: number;
  op: string;
  line: number;
  message: string;
  expressionEval?: string;
  locals: Record<string, string | number | boolean>;
  nodes: Record<string, BstNodeSnapshot>;
  rootId: string | null;
  activeNodeId: string | null;
  visitedIds: string[];
  highlightedNewId: string | null;
  pendingOps: Array<{ type: 'insert' | 'search'; value: number }>;
  currentOpIndex: number;
  metrics: GenericTraceMetrics;
}

export interface GraphNodeDef {
  id: string;
  label: string;
  x: number;
  y: number;
}

export interface GraphEdgeDef {
  id: string;
  from: string;
  to: string;
}

export interface GraphAlgorithmStep {
  kind: 'graph';
  stepIndex: number;
  op: string;
  line: number;
  message: string;
  expressionEval?: string;
  locals: Record<string, string | number | boolean>;
  graphNodes: GraphNodeDef[];
  graphEdges: GraphEdgeDef[];
  activeNodeId: string | null;
  activeEdgeId: string | null;
  visited: string[];
  queue: string[];
  distances: Record<string, number | null>;
  parentMap: Record<string, string | null>;
  metrics: GenericTraceMetrics;
}

export interface DpAlgorithmStep {
  kind: 'dp';
  stepIndex: number;
  op: string;
  line: number;
  message: string;
  expressionEval?: string;
  locals: Record<string, string | number | boolean>;
  coins: number[];
  amount: number;
  dp: Array<number | null>; // null represents Infinity
  activeAmount: number;
  activeCoin: number | null;
  dependencyAmount: number | null;
  metrics: GenericTraceMetrics;
}

export type NonRecursionTraceStep =
  | ArrayAlgorithmStep
  | StackAlgorithmStep
  | BstAlgorithmStep
  | GraphAlgorithmStep
  | DpAlgorithmStep;

export interface LiveConceptDefinition {
  id: string;
  code: Record<CodeLanguage, string[]>;
  paramLabel: string;
  minParam: number;
  maxParam: number;
  defaultParam: number;
  supportsCustomArray?: boolean;
  defaultCustomArray?: number[];
  generateTrace: (param: number, customArray?: number[]) => NonRecursionTraceStep[];
}

export type StudioUnifiedStep =
  | ({ kind: 'recursion' } & RecursionTraceStep)
  | NonRecursionTraceStep;
