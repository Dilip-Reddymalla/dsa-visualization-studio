import type {
  GraphAlgorithmStep,
  GraphEdgeDef,
  GraphNodeDef,
  LiveConceptDefinition,
} from '@/engine/trace/studioTypes';

const NODES: GraphNodeDef[] = [
  { id: 'A', label: 'A', x: 90, y: 150 },
  { id: 'B', label: 'B', x: 220, y: 65 },
  { id: 'C', label: 'C', x: 220, y: 235 },
  { id: 'D', label: 'D', x: 370, y: 65 },
  { id: 'E', label: 'E', x: 370, y: 155 },
  { id: 'F', label: 'F', x: 370, y: 245 },
  { id: 'G', label: 'G', x: 520, y: 150 },
];

const EDGES: GraphEdgeDef[] = [
  { id: 'A-B', from: 'A', to: 'B' },
  { id: 'A-C', from: 'A', to: 'C' },
  { id: 'B-D', from: 'B', to: 'D' },
  { id: 'B-E', from: 'B', to: 'E' },
  { id: 'C-E', from: 'C', to: 'E' },
  { id: 'C-F', from: 'C', to: 'F' },
  { id: 'D-G', from: 'D', to: 'G' },
  { id: 'E-G', from: 'E', to: 'G' },
  { id: 'F-G', from: 'F', to: 'G' },
];

const ADJ: Record<string, string[]> = {
  A: ['B', 'C'],
  B: ['A', 'D', 'E'],
  C: ['A', 'E', 'F'],
  D: ['B', 'G'],
  E: ['B', 'C', 'G'],
  F: ['C', 'G'],
  G: ['D', 'E', 'F'],
};

export const bfsGraphConcept: LiveConceptDefinition = {
  id: 'bfsGraph',
  paramLabel: 'Start Node',
  minParam: 0,
  maxParam: 6,
  defaultParam: 0,
  code: {
    ts: [
      'function bfs(start: string) {',
      '  const queue = [start]; dist[start] = 0;',
      '  while (queue.length > 0) {',
      '    const u = queue.shift()!;',
      '    for (const v of adj[u]) {',
      '      if (!(v in dist)) {',
      '        dist[v] = dist[u] + 1; queue.push(v);',
      '      }',
      '    }',
      '  }',
      '}',
    ],
    py: [
      'def bfs(start: str):',
      '  queue = deque([start]); dist[start] = 0',
      '  while queue:',
      '    u = queue.popleft()',
      '    for v in adj[u]:',
      '      if v not in dist:',
      '        dist[v] = dist[u] + 1; queue.append(v)',
      '  # end if',
      '  # end for',
      '  # end while',
      '# done',
    ],
    cpp: [
      'void bfs(string start) {',
      '  queue<string> q; q.push(start); dist[start] = 0;',
      '  while (!q.empty()) {',
      '    string u = q.front(); q.pop();',
      '    for (auto& v : adj[u]) {',
      '      if (!dist.count(v)) {',
      '        dist[v] = dist[u] + 1; q.push(v);',
      '      }',
      '    }',
      '  }',
      '}',
    ],
    java: [
      'void bfs(String start) {',
      '  Queue<String> q = new ArrayDeque<>(); q.add(start); dist.put(start, 0);',
      '  while (!q.isEmpty()) {',
      '    String u = q.poll();',
      '    for (String v : adj.get(u)) {',
      '      if (!dist.containsKey(v)) {',
      '        dist.put(v, dist.get(u) + 1); q.add(v);',
      '      }',
      '    }',
      '  }',
      '}',
    ],
    pseudo: [
      'fn bfs(start):',
      '  queue = [start]; dist[start] = 0',
      '  while queue not empty:',
      '    u = queue.dequeue()',
      '    for each neighbor v of u:',
      '      if v is unvisited:',
      '        dist[v] = dist[u] + 1; enqueue(v)',
      '      end if',
      '    end for',
      '  end while',
      'end',
    ],
  },
  generateTrace: (startIdx) => {
    const clampedIdx = Math.max(0, Math.min(NODES.length - 1, Math.round(startIdx)));
    const startId = NODES[clampedIdx].id;
    const queue: string[] = [startId];
    const visited = new Set<string>([startId]);
    const distances: Record<string, number | null> = Object.fromEntries(
      NODES.map((n) => [n.id, n.id === startId ? 0 : null])
    );
    const parentMap: Record<string, string | null> = Object.fromEntries(
      NODES.map((n) => [n.id, null])
    );

    const steps: GraphAlgorithmStep[] = [];
    let edgesChecked = 0;

    const findEdgeId = (u: string, v: string) =>
      EDGES.find((e) => (e.from === u && e.to === v) || (e.from === v && e.to === u))?.id ?? null;

    const push = (
      op: string,
      line: number,
      message: string,
      opts?: {
        activeNodeId?: string | null;
        activeEdgeId?: string | null;
        locals?: Record<string, string | number | boolean>;
        expressionEval?: string;
      }
    ) => {
      steps.push({
        kind: 'graph',
        stepIndex: steps.length,
        op,
        line,
        message,
        expressionEval: opts?.expressionEval,
        locals: opts?.locals ?? {},
        graphNodes: NODES,
        graphEdges: EDGES,
        activeNodeId: opts?.activeNodeId ?? null,
        activeEdgeId: opts?.activeEdgeId ?? null,
        visited: Array.from(visited),
        queue: [...queue],
        distances: { ...distances },
        parentMap: { ...parentMap },
        metrics: {
          items: [
            { label: 'Visited', value: visited.size, tone: 'returned' },
            { label: 'Queue', value: queue.length, tone: 'active' },
            { label: 'Edges Checked', value: edgesChecked, tone: 'base' },
          ],
        },
      });
    };

    push('EVAL', 2, `Enqueue start vertex ${startId} with dist[${startId}] = 0`, {
      activeNodeId: startId,
      locals: { start: startId, queue: `[${startId}]` },
      expressionEval: `dist[${startId}] = 0`,
    });

    while (queue.length > 0) {
      const u = queue.shift()!;
      push('POP', 4, `Dequeue u = ${u} (distance ${distances[u]})`, {
        activeNodeId: u,
        locals: { u, 'dist[u]': distances[u] ?? 0, queue: `[${queue.join(',')}]` },
        expressionEval: `u = ${u}`,
      });

      for (const v of ADJ[u]) {
        edgesChecked += 1;
        const edgeId = findEdgeId(u, v);

        if (distances[v] === null) {
          distances[v] = (distances[u] ?? 0) + 1;
          parentMap[v] = u;
          visited.add(v);
          queue.push(v);
          push('PUSH', 7, `Discover unvisited ${v} via ${u}: dist[${v}] = ${distances[v]}, enqueue ${v}`, {
            activeNodeId: v,
            activeEdgeId: edgeId,
            locals: { u, v, 'dist[v]': distances[v] ?? 0 },
            expressionEval: `dist[${v}] = ${distances[u]} + 1 = ${distances[v]}`,
          });
        } else {
          push('COMPARE', 6, `Neighbor ${v} already visited (dist=${distances[v]}) — skip`, {
            activeNodeId: u,
            activeEdgeId: edgeId,
            locals: { u, v, 'dist[v]': distances[v] ?? 0 },
            expressionEval: `${v} already visited`,
          });
        }
      }
    }

    push('COMPLETE', 11, `BFS complete from ${startId} — all ${visited.size} reachable vertices settled`, {
      activeNodeId: startId,
      locals: { start: startId, visited: visited.size },
      expressionEval: `All reachable nodes visited`,
    });

    return steps;
  },
};
