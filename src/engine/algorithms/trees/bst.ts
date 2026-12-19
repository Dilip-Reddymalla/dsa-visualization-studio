import type {
  BstAlgorithmStep,
  BstNodeSnapshot,
  LiveConceptDefinition,
} from '@/engine/trace/studioTypes';

function cloneBstNodes(
  nodes: Record<string, BstNodeSnapshot>
): Record<string, BstNodeSnapshot> {
  const copy: Record<string, BstNodeSnapshot> = {};
  for (const k of Object.keys(nodes)) {
    copy[k] = { ...nodes[k] };
  }
  return copy;
}

export const bstConcept: LiveConceptDefinition = {
  id: 'bst',
  paramLabel: 'Search Key',
  minParam: 10,
  maxParam: 80,
  defaultParam: 35,
  code: {
    ts: [
      'function insert(node: Node | null, val: number): Node {',
      '  if (!node) return new Node(val);',
      '  if (val < node.val) node.left = insert(node.left, val);',
      '  else if (val > node.val) node.right = insert(node.right, val);',
      '  return node;',
      '}',
      'function search(node: Node | null, target: number): boolean {',
      '  if (!node) return false; if (node.val === target) return true;',
      '  return target < node.val ? search(node.left, target) : search(node.right, target);',
      '}',
    ],
    py: [
      'def insert(node, val):',
      '  if not node: return Node(val)',
      '  if val < node.val: node.left = insert(node.left, val)',
      '  elif val > node.val: node.right = insert(node.right, val)',
      '  return node',
      '# search phase',
      'def search(node, target):',
      '  if not node: return False; if node.val == target: return True',
      '  return search(node.left, target) if target < node.val else search(node.right, target)',
      '# end',
    ],
    cpp: [
      'Node* insert(Node* node, int val) {',
      '  if (!node) return new Node(val);',
      '  if (val < node->val) node->left = insert(node->left, val);',
      '  else if (val > node->val) node->right = insert(node->right, val);',
      '  return node;',
      '}',
      'bool search(Node* node, int target) {',
      '  if (!node) return false; if (node->val == target) return true;',
      '  return target < node->val ? search(node->left, target) : search(node->right, target);',
      '}',
    ],
    java: [
      'Node insert(Node node, int val) {',
      '  if (node == null) return new Node(val);',
      '  if (val < node.val) node.left = insert(node.left, val);',
      '  else if (val > node.val) node.right = insert(node.right, val);',
      '  return node;',
      '}',
      'boolean search(Node node, int target) {',
      '  if (node == null) return false; if (node.val == target) return true;',
      '  return target < node.val ? search(node.left, target) : search(node.right, target);',
      '}',
    ],
    pseudo: [
      'fn insert(node, val):',
      '  if node is null then return Node(val)',
      '  if val < node.val then node.left = insert(left, val)',
      '  else if val > node.val then node.right = insert(right, val)',
      '  return node',
      '// search phase',
      'fn search(node, target):',
      '  if null return false; if node.val == target return true',
      '  if target < node.val go left else go right',
      'end',
    ],
  },
  generateTrace: (searchTarget) => {
    const insertValues = [45, 25, 65, 15, 35, 55, 75, 30];
    const pendingOps: Array<{ type: 'insert' | 'search'; value: number }> = [
      ...insertValues.map((value) => ({ type: 'insert' as const, value })),
      { type: 'search' as const, value: searchTarget },
    ];

    const nodes: Record<string, BstNodeSnapshot> = {};
    let rootId: string | null = null;
    let idCounter = 0;
    let comparisons = 0;
    const steps: BstAlgorithmStep[] = [];

    const push = (
      op: string,
      line: number,
      message: string,
      opts: {
        activeNodeId: string | null;
        visitedIds: string[];
        highlightedNewId?: string | null;
        currentOpIndex: number;
        locals?: Record<string, string | number | boolean>;
        expressionEval?: string;
      }
    ) => {
      steps.push({
        kind: 'bst',
        stepIndex: steps.length,
        op,
        line,
        message,
        expressionEval: opts.expressionEval,
        locals: opts.locals ?? {},
        nodes: cloneBstNodes(nodes),
        rootId,
        activeNodeId: opts.activeNodeId,
        visitedIds: [...opts.visitedIds],
        highlightedNewId: opts.highlightedNewId ?? null,
        pendingOps,
        currentOpIndex: opts.currentOpIndex,
        metrics: {
          items: [
            { label: 'Nodes', value: Object.keys(nodes).length, tone: 'memo' },
            { label: 'Comparisons', value: comparisons, tone: 'active' },
            { label: 'Search Key', value: searchTarget, tone: 'base' },
          ],
        },
      });
    };

    for (let opIdx = 0; opIdx < insertValues.length; opIdx++) {
      const val = insertValues[opIdx];
      const visited: string[] = [];

      if (!rootId) {
        const newId = `bst-${++idCounter}`;
        nodes[newId] = { id: newId, value: val, leftId: null, rightId: null };
        rootId = newId;
        push('INSERT', 2, `Tree empty → create root node ${val}`, {
          activeNodeId: newId,
          visitedIds: [newId],
          highlightedNewId: newId,
          currentOpIndex: opIdx,
          locals: { op: 'insert', val },
          expressionEval: `root = Node(${val})`,
        });
        continue;
      }

      let currId: string | null = rootId;
      while (currId) {
        const curr: BstNodeSnapshot = nodes[currId];
        visited.push(currId);
        comparisons += 1;

        if (val < curr.value) {
          push('COMPARE', 3, `Insert ${val}: ${val} < ${curr.value} → branch left`, {
            activeNodeId: currId,
            visitedIds: visited,
            currentOpIndex: opIdx,
            locals: { op: 'insert', val, 'node.val': curr.value },
            expressionEval: `${val} < ${curr.value} (left)`,
          });
          if (!curr.leftId) {
            const newId = `bst-${++idCounter}`;
            nodes[newId] = { id: newId, value: val, leftId: null, rightId: null };
            curr.leftId = newId;
            push('INSERT', 2, `Attached new leaf ${val} as left child of ${curr.value}`, {
              activeNodeId: newId,
              visitedIds: [...visited, newId],
              highlightedNewId: newId,
              currentOpIndex: opIdx,
              locals: { op: 'insert', val },
              expressionEval: `${curr.value}.left = ${val}`,
            });
            break;
          }
          currId = curr.leftId;
        } else {
          push('COMPARE', 4, `Insert ${val}: ${val} > ${curr.value} → branch right`, {
            activeNodeId: currId,
            visitedIds: visited,
            currentOpIndex: opIdx,
            locals: { op: 'insert', val, 'node.val': curr.value },
            expressionEval: `${val} > ${curr.value} (right)`,
          });
          if (!curr.rightId) {
            const newId = `bst-${++idCounter}`;
            nodes[newId] = { id: newId, value: val, leftId: null, rightId: null };
            curr.rightId = newId;
            push('INSERT', 2, `Attached new leaf ${val} as right child of ${curr.value}`, {
              activeNodeId: newId,
              visitedIds: [...visited, newId],
              highlightedNewId: newId,
              currentOpIndex: opIdx,
              locals: { op: 'insert', val },
              expressionEval: `${curr.value}.right = ${val}`,
            });
            break;
          }
          currId = curr.rightId;
        }
      }
    }

    // Search Phase
    const searchOpIdx = insertValues.length;
    const searchVisited: string[] = [];
    let currId: string | null = rootId;
    let found = false;

    while (currId) {
      const curr: BstNodeSnapshot = nodes[currId];
      searchVisited.push(currId);
      comparisons += 1;

      if (curr.value === searchTarget) {
        found = true;
        push('COMPLETE', 8, `Search hit! Found target ${searchTarget} at node ${curr.value}`, {
          activeNodeId: currId,
          visitedIds: searchVisited,
          highlightedNewId: currId,
          currentOpIndex: searchOpIdx,
          locals: { op: 'search', target: searchTarget, 'node.val': curr.value, found: true },
          expressionEval: `${curr.value} === ${searchTarget} → true`,
        });
        break;
      }

      const goLeft = searchTarget < curr.value;
      push(
        'COMPARE',
        9,
        `Search ${searchTarget}: ${searchTarget} ${goLeft ? '<' : '>'} ${curr.value} → go ${goLeft ? 'left' : 'right'}`,
        {
          activeNodeId: currId,
          visitedIds: searchVisited,
          currentOpIndex: searchOpIdx,
          locals: { op: 'search', target: searchTarget, 'node.val': curr.value },
          expressionEval: `${searchTarget} ${goLeft ? '<' : '>'} ${curr.value}`,
        }
      );

      currId = goLeft ? curr.leftId : curr.rightId;
    }

    if (!found) {
      push('COMPLETE', 8, `Reached null leaf — target ${searchTarget} is not in the BST`, {
        activeNodeId: null,
        visitedIds: searchVisited,
        currentOpIndex: searchOpIdx,
        locals: { op: 'search', target: searchTarget, found: false },
        expressionEval: 'return false',
      });
    }

    return steps;
  },
};
