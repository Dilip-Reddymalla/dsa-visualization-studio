import { TraceRecorder } from '@/engine/trace/TraceRecorder';
import type { RecursionAlgorithmDef } from '@/engine/trace/types';

export const factorialAlgorithm: RecursionAlgorithmDef = {
  id: 'factorial',
  title: 'Factorial (Linear Stack)',
  shortTitle: 'Factorial',
  category: 'Linear',
  tagline: 'Pure linear recursion: watch the Call Stack build down to n = 1, then unwind',
  recurrence: 'T(n) = T(n-1) + O(1)',
  timeComplexity: 'O(n)',
  spaceComplexity: 'O(n) stack frames',
  realWorldUses: [
    'Understanding LIFO Call Stack growth and deferred multiplication on unwind',
    'Permutations, combinations (nCr), and Taylor series coefficients',
    'Comparing standard recursion vs tail-call accumulation',
  ],
  keyInsight:
    'Nothing multiplies while going down the stack. All n frames pause at line 3 until fact(1) hits the base case and triggers the return cascade.',
  paramLabel: 'n',
  minN: 1,
  maxN: 8,
  defaultInput: { n: 5 },
  code: {
    ts: [
      'function fact(n: number): number {',
      '  if (n <= 1) return 1;',
      '  const sub = fact(n - 1);',
      '  const res = n * sub;',
      '  return res;',
      '}',
    ],
    py: [
      'def fact(n: int) -> int:',
      '  if n <= 1: return 1',
      '  sub = fact(n - 1)',
      '  res = n * sub',
      '  return res',
    ],
    cpp: [
      'int fact(int n) {',
      '  if (n <= 1) return 1;',
      '  int sub = fact(n - 1);',
      '  int res = n * sub;',
      '  return res;',
      '}',
    ],
    java: [
      'int fact(int n) {',
      '  if (n <= 1) return 1;',
      '  int sub = fact(n - 1);',
      '  int res = n * sub;',
      '  return res;',
      '}',
    ],
    pseudo: [
      'fn fact(n):',
      '  if n <= 1 then return 1',
      '  sub = call fact(n - 1)',
      '  res = n * sub',
      '  return res',
    ],
  },
  generateTrace: ({ n }) => {
    const clampedN = Math.max(1, Math.min(8, Math.round(n)));
    const rec = new TraceRecorder({
      type: 'linear',
      expressionChain: `fact(${clampedN})`,
    });

    function fact(val: number, parentId: string | null, chain: string[]): number {
      const nodeId = rec.pushCall({
        parentId,
        label: `fact(${val})`,
        edgeLabel: parentId ? 'n-1' : undefined,
        line: 1,
        vars: { n: val, sub: '?', res: '?' },
        message: `Push stack frame fact(${val})`,
        expressionEval: `n = ${val}`,
      });

      rec.aux = { type: 'linear', expressionChain: chain.join(' × ') };
      rec.stepEval(nodeId, 2, `Check base case: is ${val} <= 1?`, `${val} <= 1 → ${val <= 1}`);

      if (val <= 1) {
        rec.markBaseAndReturn(
          nodeId,
          2,
          1,
          `Base case! fact(${val}) returns 1 to start unwinding`,
          `return 1`
        );
        return 1;
      }

      rec.stepEval(
        nodeId,
        3,
        `Pause fact(${val}) and call fact(${val - 1})`,
        `${val} × fact(${val - 1})`
      );
      const sub = fact(val - 1, nodeId, [...chain.slice(0, -1), String(val), `fact(${val - 1})`]);
      rec.updateFrameVars(nodeId, { sub });

      const res = val * sub;
      rec.updateFrameVars(nodeId, { res });
      rec.aux = {
        type: 'linear',
        expressionChain: `${val} × ${sub} = ${res}`,
      };

      rec.stepEval(
        nodeId,
        4,
        `Unwind frame fact(${val}): compute ${val} × ${sub} = ${res}`,
        `res = ${val} × ${sub} = ${res}`
      );

      rec.returnCall(nodeId, 5, res, `Pop fact(${val}) and return ${res}`, `return ${res}`);
      return res;
    }

    const ans = fact(clampedN, null, [`fact(${clampedN})`]);
    rec.aux = { type: 'linear', expressionChain: `fact(${clampedN}) = ${ans}` };
    rec.complete(5, `Completed fact(${clampedN}) = ${ans}`, `Result: ${ans}`);
    return rec.getSteps();
  },
};
