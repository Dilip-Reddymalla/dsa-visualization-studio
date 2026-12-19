import { TraceRecorder } from '@/engine/trace/TraceRecorder';
import type { RecursionAlgorithmDef } from '@/engine/trace/types';

export const nQueensAlgorithm: RecursionAlgorithmDef = {
  id: 'nQueens',
  title: 'N-Queens Backtracking',
  shortTitle: 'N-Queens',
  category: 'Backtracking',
  tagline: 'Constraint pruning in action: place queens row-by-row and prune attacks early',
  recurrence: 'T(n) <= n · T(n-1) + O(n)',
  timeComplexity: 'O(n!)',
  spaceComplexity: 'O(n) board + stack',
  realWorldUses: [
    'Constraint Satisfaction Problems (CSP), scheduling & SAT solvers',
    'Demonstrating early branch pruning vs brute-force search',
    'VLSI placement & resource-conflict optimization',
  ],
  keyInsight:
    'Whenever a candidate square (row, col) shares a column or diagonal with an earlier queen, the entire subtree beneath it is pruned immediately without recursing.',
  paramLabel: 'Board Size (N)',
  minN: 4,
  maxN: 5,
  defaultInput: { n: 4 },
  code: {
    ts: [
      'function placeQueen(row: number, board: number[]) {',
      '  if (row === N) { solutions.push([...board]); return; }',
      '  for (let col = 0; col < N; col++) {',
      '    if (!isSafe(row, col, board)) continue; // prune',
      '    board[row] = col;',
      '    placeQueen(row + 1, board);',
      '    board[row] = -1; // backtrack',
      '  }',
      '}',
    ],
    py: [
      'def place_queen(row: int, board: list[int]):',
      '  if row == N: solutions.append(board[:]); return',
      '  for col in range(N):',
      '    if not is_safe(row, col, board): continue # prune',
      '    board[row] = col',
      '    place_queen(row + 1, board)',
      '    board[row] = -1 # backtrack',
    ],
    cpp: [
      'void placeQueen(int row, vector<int>& board) {',
      '  if (row == N) { solutions.push_back(board); return; }',
      '  for (int col = 0; col < N; col++) {',
      '    if (!isSafe(row, col, board)) continue; // prune',
      '    board[row] = col;',
      '    placeQueen(row + 1, board);',
      '    board[row] = -1; // backtrack',
      '  }',
      '}',
    ],
    java: [
      'void placeQueen(int row, int[] board) {',
      '  if (row == N) { solutions.add(board.clone()); return; }',
      '  for (int col = 0; col < N; col++) {',
      '    if (!isSafe(row, col, board)) continue; // prune',
      '    board[row] = col;',
      '    placeQueen(row + 1, board);',
      '    board[row] = -1; // backtrack',
      '  }',
      '}',
    ],
    pseudo: [
      'fn placeQueen(row, board):',
      '  if row == N then save(board); return',
      '  for col = 0 to N - 1:',
      '    if not isSafe(row, col) then continue (prune)',
      '    set board[row] = col',
      '    call placeQueen(row + 1, board)',
      '    reset board[row] = -1 (backtrack)',
    ],
  },
  generateTrace: ({ n }) => {
    const N = Math.max(4, Math.min(5, Math.round(n)));
    const board = Array(N).fill(-1);
    const solutions: number[][] = [];
    // Cap at first 1-2 solutions for N=5 so tree stays crisp and readable
    const maxSolutions = N === 5 ? 1 : 2;

    const rec = new TraceRecorder({
      type: 'nQueens',
      n: N,
      board: [...board],
      probeRow: 0,
      probeCol: -1,
      conflictCell: null,
      solutions: [],
    });

    function findConflict(r: number, c: number): [number, number] | null {
      for (let prevR = 0; prevR < r; prevR++) {
        const prevC = board[prevR];
        if (prevC === c || Math.abs(prevR - r) === Math.abs(prevC - c)) {
          return [prevR, prevC];
        }
      }
      return null;
    }

    function solve(row: number, parentId: string | null, edgeLabel?: string): boolean {
      const nodeId = rec.pushCall({
        parentId,
        label: `row(${row})`,
        edgeLabel,
        line: 1,
        vars: { row, col: '-', board: `[${board.join(',')}]` },
        message: `Try placing Queen on row ${row}`,
        expressionEval: `row = ${row}`,
      });

      rec.aux = {
        type: 'nQueens',
        n: N,
        board: [...board],
        probeRow: row,
        probeCol: -1,
        conflictCell: null,
        solutions: solutions.map((s) => [...s]),
      };

      rec.stepEval(nodeId, 2, `Check solved: is row (${row}) === ${N}?`, `${row} === ${N} → ${row === N}`);
      if (row === N) {
        solutions.push([...board]);
        rec.aux = {
          type: 'nQueens',
          n: N,
          board: [...board],
          probeRow: row,
          probeCol: -1,
          conflictCell: null,
          solutions: solutions.map((s) => [...s]),
        };
        rec.markBaseAndReturn(
          nodeId,
          2,
          `✓ #${solutions.length}`,
          `Solution #${solutions.length} found: [${board.join(', ')}]`
        );
        return solutions.length >= maxSolutions;
      }

      for (let col = 0; col < N; col++) {
        rec.updateFrameVars(nodeId, { col });
        const conflict = findConflict(row, col);

        rec.aux = {
          type: 'nQueens',
          n: N,
          board: [...board],
          probeRow: row,
          probeCol: col,
          conflictCell: conflict,
          solutions: solutions.map((s) => [...s]),
        };

        if (conflict) {
          // Spawn a lightweight pruned leaf node to visualize pruned search space
          const prunedId = rec.pushCall({
            parentId: nodeId,
            label: `(${row},${col})`,
            edgeLabel: `c=${col}`,
            line: 4,
            vars: { row, col },
            message: `Conflict at (${row}, ${col}) with Queen at (${conflict[0]}, ${conflict[1]})`,
            expressionEval: `isSafe(${row}, ${col}) → false`,
          });
          rec.markPruneAndReturn(
            prunedId,
            4,
            `Pruned (${row}, ${col}) — attacked by (${conflict[0]}, ${conflict[1]})`
          );
          continue;
        }

        rec.stepEval(
          nodeId,
          4,
          `Square (${row}, ${col}) is safe!`,
          `isSafe(${row}, ${col}) → true`
        );

        board[row] = col;
        rec.aux = {
          type: 'nQueens',
          n: N,
          board: [...board],
          probeRow: row,
          probeCol: col,
          conflictCell: null,
          solutions: solutions.map((s) => [...s]),
        };
        rec.stepEval(nodeId, 5, `Place Queen at (${row}, ${col})`, `board[${row}] = ${col}`, 'MOVE');

        rec.stepEval(nodeId, 6, `Recurse to row ${row + 1}`);
        const stop = solve(row + 1, nodeId, `Q@${col}`);

        board[row] = -1;
        rec.aux = {
          type: 'nQueens',
          n: N,
          board: [...board],
          probeRow: row,
          probeCol: col,
          conflictCell: null,
          solutions: solutions.map((s) => [...s]),
        };
        rec.stepEval(nodeId, 7, `Backtrack: remove Queen from (${row}, ${col})`, `board[${row}] = -1`);

        if (stop) break;
      }

      rec.returnCall(nodeId, 7, 'back', `Return from row ${row}`);
      return solutions.length >= maxSolutions;
    }

    solve(0, null);
    rec.complete(
      7,
      `Found ${solutions.length} valid ${N}-Queens placement(s) with early pruning`,
      `Solutions: ${solutions.length}`
    );
    return rec.getSteps();
  },
};
