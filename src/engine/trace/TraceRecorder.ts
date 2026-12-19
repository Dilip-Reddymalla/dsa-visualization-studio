import type {
  AuxState,
  CallStackFrame,
  RecursionTraceStep,
  RecursionTreeNode,
  TraceMetrics,
  TraceOpType,
} from './types';

function cloneNodes(nodes: Record<string, RecursionTreeNode>): Record<string, RecursionTreeNode> {
  const copy: Record<string, RecursionTreeNode> = {};
  for (const key of Object.keys(nodes)) {
    const n = nodes[key];
    copy[key] = {
      ...n,
      childrenIds: [...n.childrenIds],
      vars: { ...n.vars },
    };
  }
  return copy;
}

function cloneStack(stack: CallStackFrame[]): CallStackFrame[] {
  return stack.map((f) => ({
    ...f,
    vars: { ...f.vars },
  }));
}

function cloneAux(aux: AuxState): AuxState {
  switch (aux.type) {
    case 'memo':
      return { ...aux, cache: { ...aux.cache } };
    case 'hanoi':
      return {
        ...aux,
        pegs: {
          A: [...aux.pegs.A],
          B: [...aux.pegs.B],
          C: [...aux.pegs.C],
        },
        lastMove: aux.lastMove ? { ...aux.lastMove } : undefined,
      };
    case 'subsets':
      return {
        ...aux,
        nums: [...aux.nums],
        current: [...aux.current],
        results: aux.results.map((r) => [...r]),
      };
    case 'mergeSort':
      return {
        ...aux,
        array: [...aux.array],
        activeRange: aux.activeRange ? [...aux.activeRange] : null,
        leftRange: aux.leftRange ? [...aux.leftRange] : null,
        rightRange: aux.rightRange ? [...aux.rightRange] : null,
        comparingIndices: [...aux.comparingIndices],
        mergedRange: aux.mergedRange ? [...aux.mergedRange] : null,
      };
    case 'nQueens':
      return {
        ...aux,
        board: [...aux.board],
        conflictCell: aux.conflictCell ? [...aux.conflictCell] : null,
        solutions: aux.solutions.map((s) => [...s]),
      };
    case 'linear':
      return { ...aux };
  }
}

export class TraceRecorder {
  private steps: RecursionTraceStep[] = [];
  private nodes: Record<string, RecursionTreeNode> = {};
  private rootNodeId: string | null = null;
  private callStack: CallStackFrame[] = [];
  private nodeCounter = 0;
  private metrics: TraceMetrics = {
    totalCalls: 0,
    activeDepth: 0,
    peakDepth: 0,
    baseCases: 0,
    memoHits: 0,
    prunedCount: 0,
    returnsCount: 0,
  };

  constructor(private initialAux: AuxState) {}

  get aux(): AuxState {
    return this.initialAux;
  }

  set aux(next: AuxState) {
    this.initialAux = next;
  }

  get currentStackDepth(): number {
    return this.callStack.length;
  }

  private emit(
    op: TraceOpType,
    line: number,
    activeNodeId: string | null,
    message: string,
    opts?: {
      activeEdgeId?: string | null;
      edgeDirection?: 'down' | 'up';
      expressionEval?: string;
    }
  ) {
    this.metrics.activeDepth = this.callStack.length;
    if (this.callStack.length > this.metrics.peakDepth) {
      this.metrics.peakDepth = this.callStack.length;
    }

    this.steps.push({
      stepIndex: this.steps.length,
      op,
      line,
      activeNodeId,
      activeEdgeId: opts?.activeEdgeId ?? null,
      edgeDirection: opts?.edgeDirection,
      message,
      expressionEval: opts?.expressionEval,
      callStack: cloneStack(this.callStack),
      nodes: cloneNodes(this.nodes),
      rootNodeId: this.rootNodeId,
      aux: cloneAux(this.initialAux),
      metrics: { ...this.metrics },
    });
  }

  pushCall(opts: {
    parentId: string | null;
    label: string;
    edgeLabel?: string;
    line: number;
    vars: Record<string, string | number | boolean>;
    message: string;
    expressionEval?: string;
  }): string {
    const id = `n${++this.nodeCounter}`;
    const depth = this.callStack.length;

    // Parent frame transitions to waiting
    if (this.callStack.length > 0) {
      const parentFrame = this.callStack[this.callStack.length - 1];
      parentFrame.status = 'waiting';
      parentFrame.waitingOn = opts.label;
      if (this.nodes[parentFrame.nodeId]) {
        this.nodes[parentFrame.nodeId].status = 'waiting';
      }
    }

    const node: RecursionTreeNode = {
      id,
      parentId: opts.parentId,
      childrenIds: [],
      label: opts.label,
      edgeLabel: opts.edgeLabel,
      status: 'active',
      depth,
      vars: { ...opts.vars },
      spawnStep: this.steps.length,
    };

    this.nodes[id] = node;
    if (!this.rootNodeId) {
      this.rootNodeId = id;
    }
    if (opts.parentId && this.nodes[opts.parentId]) {
      this.nodes[opts.parentId].childrenIds.push(id);
    }

    this.callStack.push({
      frameId: `f-${id}`,
      nodeId: id,
      label: opts.label,
      depth,
      line: opts.line,
      vars: { ...opts.vars },
      status: 'running',
    });

    this.metrics.totalCalls += 1;
    const edgeId = opts.parentId ? `${opts.parentId}->${id}` : null;

    this.emit('CALL', opts.line, id, opts.message, {
      activeEdgeId: edgeId,
      edgeDirection: 'down',
      expressionEval: opts.expressionEval,
    });

    return id;
  }

  updateFrameVars(
    nodeId: string,
    vars: Record<string, string | number | boolean>
  ) {
    if (this.nodes[nodeId]) {
      this.nodes[nodeId].vars = { ...this.nodes[nodeId].vars, ...vars };
    }
    const frame = this.callStack.find((f) => f.nodeId === nodeId);
    if (frame) {
      frame.vars = { ...frame.vars, ...vars };
    }
  }

  stepEval(
    nodeId: string,
    line: number,
    message: string,
    expressionEval?: string,
    op: TraceOpType = 'EVAL'
  ) {
    const frame = this.callStack.find((f) => f.nodeId === nodeId);
    if (frame) {
      frame.line = line;
      frame.status = 'running';
      frame.waitingOn = undefined;
    }
    if (this.nodes[nodeId] && this.nodes[nodeId].status === 'waiting') {
      this.nodes[nodeId].status = 'active';
    }
    this.emit(op, line, nodeId, message, { expressionEval });
  }

  markBaseAndReturn(
    nodeId: string,
    line: number,
    returnValue: string | number,
    message: string,
    expressionEval?: string
  ) {
    this.metrics.baseCases += 1;
    if (this.nodes[nodeId]) {
      this.nodes[nodeId].status = 'base';
      this.nodes[nodeId].returnValue = returnValue;
      this.nodes[nodeId].returnStep = this.steps.length;
    }
    const frame = this.callStack.find((f) => f.nodeId === nodeId);
    if (frame) {
      frame.line = line;
      frame.status = 'returning';
    }
    this.emit('BASE_CASE', line, nodeId, message, { expressionEval });
    this.popFrame(nodeId, returnValue);
  }

  markMemoHitAndReturn(
    nodeId: string,
    line: number,
    returnValue: string | number,
    message: string,
    expressionEval?: string
  ) {
    this.metrics.memoHits += 1;
    if (this.nodes[nodeId]) {
      this.nodes[nodeId].status = 'memo';
      this.nodes[nodeId].returnValue = returnValue;
      this.nodes[nodeId].returnStep = this.steps.length;
    }
    const frame = this.callStack.find((f) => f.nodeId === nodeId);
    if (frame) {
      frame.line = line;
      frame.status = 'returning';
    }
    this.emit('MEMO_HIT', line, nodeId, message, { expressionEval });
    this.popFrame(nodeId, returnValue);
  }

  markPruneAndReturn(
    nodeId: string,
    line: number,
    message: string,
    expressionEval?: string
  ) {
    this.metrics.prunedCount += 1;
    if (this.nodes[nodeId]) {
      this.nodes[nodeId].status = 'pruned';
      this.nodes[nodeId].returnValue = '×';
      this.nodes[nodeId].returnStep = this.steps.length;
    }
    const frame = this.callStack.find((f) => f.nodeId === nodeId);
    if (frame) {
      frame.line = line;
      frame.status = 'returning';
    }
    this.emit('PRUNE', line, nodeId, message, { expressionEval });
    this.popFrame(nodeId, undefined, true);
  }

  returnCall(
    nodeId: string,
    line: number,
    returnValue: string | number,
    message: string,
    expressionEval?: string
  ) {
    this.metrics.returnsCount += 1;
    const node = this.nodes[nodeId];
    if (node) {
      node.status = 'returned';
      node.returnValue = returnValue;
      node.returnStep = this.steps.length;
    }
    const frame = this.callStack.find((f) => f.nodeId === nodeId);
    if (frame) {
      frame.line = line;
      frame.status = 'returning';
    }
    const edgeId = node?.parentId ? `${node.parentId}->${nodeId}` : null;
    this.emit('RETURN', line, nodeId, message, {
      activeEdgeId: edgeId,
      edgeDirection: 'up',
      expressionEval,
    });
    this.popFrame(nodeId, returnValue);
  }

  private popFrame(nodeId: string, _returnValue?: string | number, keepPruned = false) {
    const idx = this.callStack.findIndex((f) => f.nodeId === nodeId);
    if (idx !== -1) {
      this.callStack.splice(idx, 1);
    }
    if (!keepPruned && this.nodes[nodeId] && this.nodes[nodeId].status === 'active') {
      this.nodes[nodeId].status = 'returned';
    }
    // Resume parent frame visually
    if (this.callStack.length > 0) {
      const parent = this.callStack[this.callStack.length - 1];
      parent.status = 'running';
      parent.waitingOn = undefined;
      if (this.nodes[parent.nodeId] && this.nodes[parent.nodeId].status === 'waiting') {
        this.nodes[parent.nodeId].status = 'active';
      }
    }
  }

  complete(line: number, message: string, expressionEval?: string) {
    this.emit('COMPLETE', line, this.rootNodeId, message, { expressionEval });
  }

  getSteps(): RecursionTraceStep[] {
    return this.steps;
  }
}
