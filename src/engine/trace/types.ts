export type TraceOpType =
  | 'CALL'
  | 'EVAL'
  | 'BASE_CASE'
  | 'MEMO_HIT'
  | 'PRUNE'
  | 'MOVE'
  | 'RETURN'
  | 'COMPLETE';

export type NodeVisualStatus =
  | 'active'
  | 'waiting'
  | 'base'
  | 'memo'
  | 'pruned'
  | 'returned';

export type CodeLanguage = 'ts' | 'py' | 'cpp' | 'java' | 'pseudo';

export interface CallStackFrame {
  frameId: string;
  nodeId: string;
  label: string;
  depth: number;
  line: number;
  vars: Record<string, string | number | boolean>;
  status: 'running' | 'waiting' | 'returning';
  waitingOn?: string;
}

export interface RecursionTreeNode {
  id: string;
  parentId: string | null;
  childrenIds: string[];
  label: string;
  edgeLabel?: string;
  status: NodeVisualStatus;
  depth: number;
  vars: Record<string, string | number | boolean>;
  returnValue?: string | number;
  spawnStep: number;
  returnStep?: number;
}

export interface AuxHanoiState {
  type: 'hanoi';
  n: number;
  pegs: { A: number[]; B: number[]; C: number[] };
  lastMove?: { disk: number; from: 'A' | 'B' | 'C'; to: 'A' | 'B' | 'C' };
}

export interface AuxMemoState {
  type: 'memo';
  memoized: boolean;
  cache: Record<string, number>;
  lastHitKey?: string;
  callsSavedEstimate: number;
}

export interface AuxSubsetState {
  type: 'subsets';
  nums: number[];
  index: number;
  current: number[];
  results: number[][];
  decision?: 'pick' | 'skip' | 'collect';
}

export interface AuxMergeSortState {
  type: 'mergeSort';
  array: number[];
  activeRange: [number, number] | null;
  leftRange: [number, number] | null;
  rightRange: [number, number] | null;
  comparingIndices: number[];
  mergedRange: [number, number] | null;
}

export interface AuxQueensState {
  type: 'nQueens';
  n: number;
  board: number[]; // index = row, value = col (-1 if empty)
  probeRow: number;
  probeCol: number;
  conflictCell?: [number, number] | null;
  solutions: number[][];
}

export interface AuxLinearState {
  type: 'linear';
  expressionChain: string;
}

export type AuxState =
  | AuxMemoState
  | AuxHanoiState
  | AuxSubsetState
  | AuxMergeSortState
  | AuxQueensState
  | AuxLinearState;

export interface TraceMetrics {
  totalCalls: number;
  activeDepth: number;
  peakDepth: number;
  baseCases: number;
  memoHits: number;
  prunedCount: number;
  returnsCount: number;
}

export interface RecursionTraceStep {
  stepIndex: number;
  op: TraceOpType;
  line: number; // 1-indexed aligned across ts / py / pseudo
  activeNodeId: string | null;
  activeEdgeId: string | null;
  edgeDirection?: 'down' | 'up';
  message: string;
  expressionEval?: string;
  callStack: CallStackFrame[];
  nodes: Record<string, RecursionTreeNode>;
  rootNodeId: string | null;
  aux: AuxState;
  metrics: TraceMetrics;
}

export interface RecursionInputConfig {
  n: number;
  memoized?: boolean;
  arrayInput?: number[];
}

export interface RecursionAlgorithmDef {
  id: 'fibonacci' | 'factorial' | 'hanoi' | 'subsets' | 'mergeSort' | 'nQueens';
  title: string;
  shortTitle: string;
  category: 'Branching' | 'Linear' | 'Multi-Branch' | 'Backtracking' | 'Divide & Conquer';
  tagline: string;
  recurrence: string;
  timeComplexity: string;
  timeComplexityMemo?: string;
  spaceComplexity: string;
  realWorldUses: string[];
  keyInsight: string;
  supportsMemoToggle?: boolean;
  paramLabel: string;
  minN: number;
  maxN: number;
  defaultInput: RecursionInputConfig;
  code: Record<CodeLanguage, string[]>;
  generateTrace: (input: RecursionInputConfig) => RecursionTraceStep[];
}
