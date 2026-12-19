import type { ArrayAlgorithmStep, LiveConceptDefinition } from '@/engine/trace/studioTypes';

export const quickSortConcept: LiveConceptDefinition = {
  id: 'quickSort',
  paramLabel: 'Size',
  minParam: 5,
  maxParam: 10,
  defaultParam: 7,
  supportsCustomArray: true,
  defaultCustomArray: [42, 19, 65, 11, 53, 28, 34],
  code: {
    ts: [
      'function quickSort(arr: number[], lo: number, hi: number) {',
      '  if (lo >= hi) return;',
      '  const pivot = arr[hi]; let i = lo;',
      '  for (let j = lo; j < hi; j++) {',
      '    if (arr[j] <= pivot) { swap(arr, i, j); i++; }',
      '  }',
      '  swap(arr, i, hi); // pivot final slot',
      '  quickSort(arr, lo, i - 1); quickSort(arr, i + 1, hi);',
      '}',
    ],
    py: [
      'def quick_sort(arr: list[int], lo: int, hi: int):',
      '  if lo >= hi: return',
      '  pivot, i = arr[hi], lo',
      '  for j in range(lo, hi):',
      '    if arr[j] <= pivot: arr[i], arr[j] = arr[j], arr[i]; i += 1',
      '  # end scan',
      '  arr[i], arr[hi] = arr[hi], arr[i]',
      '  quick_sort(arr, lo, i - 1); quick_sort(arr, i + 1, hi)',
    ],
    cpp: [
      'void quickSort(vector<int>& arr, int lo, int hi) {',
      '  if (lo >= hi) return;',
      '  int pivot = arr[hi], i = lo;',
      '  for (int j = lo; j < hi; j++) {',
      '    if (arr[j] <= pivot) { swap(arr[i], arr[j]); i++; }',
      '  }',
      '  swap(arr[i], arr[hi]); // pivot final slot',
      '  quickSort(arr, lo, i - 1); quickSort(arr, i + 1, hi);',
      '}',
    ],
    java: [
      'void quickSort(int[] arr, int lo, int hi) {',
      '  if (lo >= hi) return;',
      '  int pivot = arr[hi], i = lo;',
      '  for (int j = lo; j < hi; j++) {',
      '    if (arr[j] <= pivot) { swap(arr, i, j); i++; }',
      '  }',
      '  swap(arr, i, hi); // pivot final slot',
      '  quickSort(arr, lo, i - 1); quickSort(arr, i + 1, hi);',
      '}',
    ],
    pseudo: [
      'fn quickSort(arr, lo, hi):',
      '  if lo >= hi then return',
      '  pivot = arr[hi]; i = lo',
      '  for j = lo to hi - 1:',
      '    if arr[j] <= pivot then swap(i, j); i++',
      '  end for',
      '  swap(i, hi)  // place pivot',
      '  recurse [lo..i-1] and [i+1..hi]',
    ],
  },
  generateTrace: (param, customArray) => {
    const n = Math.max(5, Math.min(10, Math.round(param)));
    const seed = [42, 19, 65, 11, 53, 28, 34, 71, 15, 48];
    const arr =
      customArray && customArray.length >= 2
        ? customArray.slice(0, 12)
        : seed.slice(0, n);
    const sorted = new Set<number>();
    const steps: ArrayAlgorithmStep[] = [];
    let comparisons = 0;
    let swaps = 0;

    const push = (
      op: string,
      line: number,
      message: string,
      opts?: Partial<ArrayAlgorithmStep>
    ) => {
      steps.push({
        kind: 'array',
        stepIndex: steps.length,
        op,
        line,
        message,
        expressionEval: opts?.expressionEval,
        locals: opts?.locals ?? {},
        array: [...arr],
        pointers: opts?.pointers ?? {},
        comparing: opts?.comparing ?? [],
        swapping: opts?.swapping ?? [],
        sorted: Array.from(sorted),
        discarded: [],
        metrics: {
          items: [
            { label: 'Comparisons', value: comparisons, tone: 'active' },
            { label: 'Swaps', value: swaps, tone: 'base' },
            { label: 'Sorted', value: sorted.size, tone: 'returned' },
          ],
        },
      });
    };

    function sort(lo: number, hi: number) {
      push('CALL', 1, `Partition subarray [${lo}..${hi}]`, {
        locals: { lo, hi },
        pointers: { lo, hi },
      });

      if (lo >= hi) {
        if (lo === hi && lo >= 0 && lo < arr.length) sorted.add(lo);
        push('BASE_CASE', 2, `Base case reached (lo=${lo} >= hi=${hi})`, {
          locals: { lo, hi },
          pointers: lo >= 0 && lo < arr.length ? { lo } : {},
        });
        return;
      }

      const pivot = arr[hi];
      let i = lo;
      push('EVAL', 3, `Select pivot = arr[${hi}] = ${pivot}, i = ${lo}`, {
        locals: { lo, hi, pivot, i },
        pointers: { pivot: hi, i },
        expressionEval: `pivot = ${pivot}`,
      });

      for (let j = lo; j < hi; j++) {
        comparisons += 1;
        push('COMPARE', 5, `Compare arr[${j}] (${arr[j]}) <= pivot (${pivot})`, {
          locals: { pivot, i, j },
          pointers: { pivot: hi, i, j },
          comparing: [j, hi],
          expressionEval: `${arr[j]} <= ${pivot} → ${arr[j] <= pivot}`,
        });

        if (arr[j] <= pivot) {
          if (i !== j) {
            [arr[i], arr[j]] = [arr[j], arr[i]];
            swaps += 1;
            push('SWAP', 5, `Swap arr[${i}] and arr[${j}] → increment i to ${i + 1}`, {
              locals: { pivot, i, j },
              pointers: { pivot: hi, i, j },
              swapping: [i, j],
              expressionEval: `swap(${i}, ${j})`,
            });
          }
          i += 1;
        }
      }

      if (i !== hi) {
        [arr[i], arr[hi]] = [arr[hi], arr[i]];
        swaps += 1;
      }
      sorted.add(i);
      push('SWAP', 7, `Place pivot ${pivot} into final sorted index ${i}`, {
        locals: { pivot, pivotIndex: i },
        pointers: { pivot: i },
        swapping: i !== hi ? [i, hi] : [],
        expressionEval: `arr[${i}] = ${pivot} (final)`,
      });

      sort(lo, i - 1);
      sort(i + 1, hi);
    }

    sort(0, arr.length - 1);
    for (let k = 0; k < arr.length; k++) sorted.add(k);
    push('COMPLETE', 8, `QuickSort complete: [${arr.join(', ')}]`, {
      locals: { status: 'sorted' },
      expressionEval: `Sorted in ${swaps} swaps`,
    });

    return steps;
  },
};
