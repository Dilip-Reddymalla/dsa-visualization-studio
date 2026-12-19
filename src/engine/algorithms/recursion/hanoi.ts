import { TraceRecorder } from '@/engine/trace/TraceRecorder';
import type { RecursionAlgorithmDef } from '@/engine/trace/types';

type Peg = 'A' | 'B' | 'C';

export const hanoiAlgorithm: RecursionAlgorithmDef = {
  id: 'hanoi',
  title: 'Tower of Hanoi',
  shortTitle: 'Hanoi',
  category: 'Multi-Branch',
  tagline: 'Classic 2-branch recursion synchronized with a live 3-peg disk stage',
  recurrence: 'T(n) = 2T(n-1) + 1',
  timeComplexity: 'O(2^n)',
  spaceComplexity: 'O(n) stack depth',
  realWorldUses: [
    'Inductive proofs & symmetric divide-and-conquer decomposition',
    'Backup rotation schemes & state-space graph shortest paths',
    'Demonstrating pre-order / in-order / post-order tree traversal equivalence',
  ],
  keyInsight:
    'Moving n disks decomposes into: move top n-1 out of the way (src → aux), move largest disk once (src → dst), then move n-1 back onto it (aux → dst).',
  paramLabel: 'Disks (n)',
  minN: 1,
  maxN: 4,
  defaultInput: { n: 3 },
  code: {
    ts: [
      'function hanoi(n: number, src: Peg, dst: Peg, aux: Peg) {',
      '  if (n === 0) return;',
      '  hanoi(n - 1, src, aux, dst);',
      '  moveDisk(n, src, dst);',
      '  hanoi(n - 1, aux, dst, src);',
      '}',
    ],
    py: [
      'def hanoi(n: int, src: str, dst: str, aux: str):',
      '  if n == 0: return',
      '  hanoi(n - 1, src, aux, dst)',
      '  move_disk(n, src, dst)',
      '  hanoi(n - 1, aux, dst, src)',
    ],
    cpp: [
      'void hanoi(int n, char src, char dst, char aux) {',
      '  if (n == 0) return;',
      '  hanoi(n - 1, src, aux, dst);',
      '  moveDisk(n, src, dst);',
      '  hanoi(n - 1, aux, dst, src);',
      '}',
    ],
    java: [
      'void hanoi(int n, char src, char dst, char aux) {',
      '  if (n == 0) return;',
      '  hanoi(n - 1, src, aux, dst);',
      '  moveDisk(n, src, dst);',
      '  hanoi(n - 1, aux, dst, src);',
      '}',
    ],
    pseudo: [
      'fn hanoi(n, src, dst, aux):',
      '  if n == 0 then return',
      '  call hanoi(n - 1, src, aux, dst)',
      '  move disk n from src to dst',
      '  call hanoi(n - 1, aux, dst, src)',
    ],
  },
  generateTrace: ({ n }) => {
    const clampedN = Math.max(1, Math.min(4, Math.round(n)));
    const pegs: { A: number[]; B: number[]; C: number[] } = {
      A: Array.from({ length: clampedN }, (_, i) => clampedN - i),
      B: [],
      C: [],
    };
    let moveCount = 0;

    const rec = new TraceRecorder({
      type: 'hanoi',
      n: clampedN,
      pegs,
    });

    function solve(
      diskCount: number,
      src: Peg,
      dst: Peg,
      aux: Peg,
      parentId: string | null,
      edgeLabel?: string
    ) {
      const nodeId = rec.pushCall({
        parentId,
        label: `h(${diskCount}, ${src}→${dst})`,
        edgeLabel,
        line: 1,
        vars: { n: diskCount, src, dst, aux },
        message: `Call hanoi(${diskCount}, ${src} → ${dst}, aux ${aux})`,
        expressionEval: `n=${diskCount}, ${src}→${dst}`,
      });

      rec.stepEval(nodeId, 2, `Check base case: n === 0?`, `n = ${diskCount} → ${diskCount === 0}`);

      if (diskCount === 0) {
        rec.markBaseAndReturn(nodeId, 2, '∅', `n = 0 reached, return immediately`);
        return;
      }

      rec.stepEval(
        nodeId,
        3,
        `Move top ${diskCount - 1} disk(s) from ${src} to ${aux}`,
        `hanoi(${diskCount - 1}, ${src}, ${aux}, ${dst})`
      );
      solve(diskCount - 1, src, aux, dst, nodeId, 'top→aux');

      // Perform physical disk move
      const moved = pegs[src].pop();
      if (moved !== undefined) {
        pegs[dst].push(moved);
        moveCount += 1;
      }
      rec.aux = {
        type: 'hanoi',
        n: clampedN,
        pegs: { A: [...pegs.A], B: [...pegs.B], C: [...pegs.C] },
        lastMove: { disk: diskCount, from: src, to: dst },
      };

      rec.stepEval(
        nodeId,
        4,
        `Move Disk ${diskCount}: Peg ${src} → Peg ${dst} (Move #${moveCount})`,
        `Disk ${diskCount}: ${src} → ${dst}`,
        'MOVE'
      );

      rec.stepEval(
        nodeId,
        5,
        `Move ${diskCount - 1} disk(s) from ${aux} onto ${dst}`,
        `hanoi(${diskCount - 1}, ${aux}, ${dst}, ${src})`
      );
      solve(diskCount - 1, aux, dst, src, nodeId, 'aux→dst');

      rec.returnCall(nodeId, 5, 'done', `Finished hanoi(${diskCount}, ${src} → ${dst})`);
    }

    solve(clampedN, 'A', 'C', 'B', null);
    rec.complete(
      5,
      `Solved ${clampedN}-disk Tower of Hanoi in ${moveCount} moves (2^${clampedN} - 1)`,
      `Total moves: ${moveCount}`
    );
    return rec.getSteps();
  },
};
