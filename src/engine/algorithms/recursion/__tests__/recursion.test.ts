import { describe, expect, it } from 'vitest';
import { RECURSION_ALGORITHMS, RECURSION_ALGORITHM_MAP } from '../index';

describe('Recursion Trace-Tape Algorithms', () => {
  it('generates balanced, line-aligned traces for every algorithm', () => {
    for (const algo of RECURSION_ALGORITHMS) {
      const steps = algo.generateTrace(algo.defaultInput);
      expect(steps.length).toBeGreaterThan(3);

      const first = steps[0];
      const last = steps[steps.length - 1];

      expect(first.op).toBe('CALL');
      expect(first.callStack.length).toBe(1);
      expect(last.op).toBe('COMPLETE');
      expect(last.callStack.length).toBe(0);

      const maxLine = Math.min(
        algo.code.ts.length,
        algo.code.py.length,
        algo.code.pseudo.length
      );
      for (const s of steps) {
        expect(s.line).toBeGreaterThanOrEqual(1);
        expect(s.line).toBeLessThanOrEqual(maxLine);
      }
    }
  });

  it('dramatically reduces Fibonacci calls when memoized', () => {
    const naive = RECURSION_ALGORITHM_MAP.fibonacci.generateTrace({ n: 6, memoized: false });
    const memo = RECURSION_ALGORITHM_MAP.fibonacci.generateTrace({ n: 6, memoized: true });

    const naiveLast = naive[naive.length - 1];
    const memoLast = memo[memo.length - 1];

    expect(naiveLast.metrics.totalCalls).toBe(25);
    expect(memoLast.metrics.totalCalls).toBeLessThan(naiveLast.metrics.totalCalls);
    expect(memoLast.metrics.memoHits).toBeGreaterThan(0);
    expect(memoLast.nodes[memoLast.rootNodeId!]?.returnValue).toBe(8);
  });

  it('computes exact Factorial, Hanoi, Subsets, MergeSort, and N-Queens outputs', () => {
    const factSteps = RECURSION_ALGORITHM_MAP.factorial.generateTrace({ n: 5 });
    const factLast = factSteps[factSteps.length - 1];
    expect(factLast.nodes[factLast.rootNodeId!]?.returnValue).toBe(120);

    const hanoiSteps = RECURSION_ALGORITHM_MAP.hanoi.generateTrace({ n: 3 });
    const hanoiLast = hanoiSteps[hanoiSteps.length - 1];
    expect(hanoiLast.aux.type === 'hanoi' && hanoiLast.aux.pegs.C).toEqual([3, 2, 1]);

    const subsetSteps = RECURSION_ALGORITHM_MAP.subsets.generateTrace({ n: 3 });
    const subsetLast = subsetSteps[subsetSteps.length - 1];
    expect(subsetLast.aux.type === 'subsets' && subsetLast.aux.results.length).toBe(8);

    const msSteps = RECURSION_ALGORITHM_MAP.mergeSort.generateTrace({
      n: 6,
      arrayInput: [38, 27, 43, 3, 9, 82],
    });
    const msLast = msSteps[msSteps.length - 1];
    expect(msLast.aux.type === 'mergeSort' && msLast.aux.array).toEqual([3, 9, 27, 38, 43, 82]);

    const nqSteps = RECURSION_ALGORITHM_MAP.nQueens.generateTrace({ n: 4 });
    const nqLast = nqSteps[nqSteps.length - 1];
    expect(nqLast.aux.type === 'nQueens' && nqLast.aux.solutions.length).toBe(2);
    expect(nqLast.metrics.prunedCount).toBeGreaterThan(0);
  });
});
