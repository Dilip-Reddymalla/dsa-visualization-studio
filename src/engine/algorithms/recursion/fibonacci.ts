import { TraceRecorder } from '@/engine/trace/TraceRecorder';
import type { RecursionAlgorithmDef } from '@/engine/trace/types';

export const fibonacciAlgorithm: RecursionAlgorithmDef = {
  id: 'fibonacci',
  title: 'Fibonacci Sequence',
  shortTitle: 'Fibonacci',
  category: 'Branching',
  tagline: 'Overlapping subproblems: compare Naive exponential branching vs Memoized pruning',
  recurrence: 'T(n) = T(n-1) + T(n-2) + O(1)',
  timeComplexity: 'O(2^n)',
  timeComplexityMemo: 'O(n)',
  spaceComplexity: 'O(n) stack depth',
  realWorldUses: [
    'Understanding overlapping subproblems before learning Dynamic Programming',
    'Visualizing exponential call-tree explosion vs top-down memoization',
    'Golden ratio growth & combinatorics tiling problems',
  ],
  keyInsight:
    'Without memoization, fib(n) recomputes identical subtrees exponentially. Enabling Memoization turns duplicate branches into O(1) cache hits.',
  supportsMemoToggle: true,
  paramLabel: 'n',
  minN: 1,
  maxN: 7,
  defaultInput: { n: 5, memoized: false },
  code: {
    ts: [
      'function fib(n: number, memo = {}): number {',
      '  if (n <= 1) return n;',
      '  if (n in memo) return memo[n];',
      '  const left = fib(n - 1, memo);',
      '  const right = fib(n - 2, memo);',
      '  memo[n] = left + right;',
      '  return memo[n];',
      '}',
    ],
    py: [
      'def fib(n: int, memo={}) -> int:',
      '  if n <= 1: return n',
      '  if n in memo: return memo[n]',
      '  left = fib(n - 1, memo)',
      '  right = fib(n - 2, memo)',
      '  memo[n] = left + right',
      '  return memo[n]',
    ],
    cpp: [
      'int fib(int n, unordered_map<int, int>& memo) {',
      '  if (n <= 1) return n;',
      '  if (memo.count(n)) return memo[n];',
      '  int left = fib(n - 1, memo);',
      '  int right = fib(n - 2, memo);',
      '  memo[n] = left + right;',
      '  return memo[n];',
      '}',
    ],
    java: [
      'int fib(int n, Map<Integer, Integer> memo) {',
      '  if (n <= 1) return n;',
      '  if (memo.containsKey(n)) return memo.get(n);',
      '  int left = fib(n - 1, memo);',
      '  int right = fib(n - 2, memo);',
      '  memo.put(n, left + right);',
      '  return memo.get(n);',
      '}',
    ],
    pseudo: [
      'fn fib(n, memo):',
      '  if n <= 1 then return n',
      '  if n in memo then return memo[n]',
      '  left  = call fib(n - 1, memo)',
      '  right = call fib(n - 2, memo)',
      '  set memo[n] = left + right',
      '  return memo[n]',
    ],
  },
  generateTrace: ({ n, memoized = false }) => {
    const clampedN = Math.max(1, Math.min(7, Math.round(n)));
    const cache: Record<number, number> = {};
    const rec = new TraceRecorder({
      type: 'memo',
      memoized,
      cache: {},
      callsSavedEstimate: 0,
    });

    function fib(val: number, parentId: string | null, edgeLabel?: string): number {
      const nodeId = rec.pushCall({
        parentId,
        label: `fib(${val})`,
        edgeLabel,
        line: 1,
        vars: { n: val, left: '?', right: '?' },
        message: `Enter fib(${val}) — push stack frame`,
        expressionEval: `fib(n = ${val})`,
      });

      rec.stepEval(
        nodeId,
        2,
        `Check base case: is ${val} <= 1?`,
        `${val} <= 1 → ${val <= 1}`
      );

      if (val <= 1) {
        rec.markBaseAndReturn(
          nodeId,
          2,
          val,
          `Base case hit! Return ${val} from fib(${val})`,
          `return ${val}`
        );
        return val;
      }

      if (memoized) {
        const hit = val in cache;
        rec.stepEval(
          nodeId,
          3,
          `Check memo cache for n = ${val}`,
          `${val} in memo → ${hit}`
        );
        if (hit) {
          const cached = cache[val];
          const aux = rec.aux;
          if (aux.type === 'memo') {
            aux.lastHitKey = String(val);
            aux.callsSavedEstimate += Math.max(1, Math.pow(2, val - 1) - 1);
          }
          rec.markMemoHitAndReturn(
            nodeId,
            3,
            cached,
            `Memo hit! memo[${val}] = ${cached} (entire subtree pruned)`,
            `memo[${val}] → ${cached}`
          );
          return cached;
        }
      }

      rec.stepEval(
        nodeId,
        4,
        `Recurse left: compute fib(${val - 1})`,
        `left = fib(${val - 1})`
      );
      const left = fib(val - 1, nodeId, 'n-1');
      rec.updateFrameVars(nodeId, { left });

      rec.stepEval(
        nodeId,
        5,
        `Left returned ${left}. Now recurse right: compute fib(${val - 2})`,
        `left = ${left}, right = fib(${val - 2})`
      );
      const right = fib(val - 2, nodeId, 'n-2');
      rec.updateFrameVars(nodeId, { right });

      const sum = left + right;
      if (memoized) {
        cache[val] = sum;
        const aux = rec.aux;
        if (aux.type === 'memo') {
          aux.cache[String(val)] = sum;
          aux.lastHitKey = undefined;
        }
      }

      rec.stepEval(
        nodeId,
        6,
        memoized
          ? `Store memo[${val}] = ${left} + ${right} = ${sum}`
          : `Combine results: ${left} + ${right} = ${sum}`,
        `${left} + ${right} = ${sum}`
      );

      rec.returnCall(
        nodeId,
        7,
        sum,
        `Return ${sum} from fib(${val})`,
        `return ${sum}`
      );
      return sum;
    }

    const ans = fib(clampedN, null);
    rec.complete(
      7,
      `Completed fib(${clampedN}) = ${ans}`,
      `Result: ${ans}`
    );
    return rec.getSteps();
  },
};
