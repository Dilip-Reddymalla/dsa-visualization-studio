import type { ArrayAlgorithmStep, LiveConceptDefinition } from '@/engine/trace/studioTypes';

export const binarySearchConcept: LiveConceptDefinition = {
  id: 'binarySearch',
  paramLabel: 'Target',
  minParam: 3,
  maxParam: 91,
  defaultParam: 37,
  supportsCustomArray: true,
  defaultCustomArray: [3, 9, 14, 21, 28, 37, 45, 58, 72, 91],
  code: {
    ts: [
      'function binarySearch(arr: number[], target: number): number {',
      '  let lo = 0, hi = arr.length - 1;',
      '  while (lo <= hi) {',
      '    const mid = Math.floor((lo + hi) / 2);',
      '    if (arr[mid] === target) return mid;',
      '    if (arr[mid] < target) lo = mid + 1;',
      '    else hi = mid - 1;',
      '  }',
      '  return -1;',
      '}',
    ],
    py: [
      'def binary_search(arr: list[int], target: int) -> int:',
      '  lo, hi = 0, len(arr) - 1',
      '  while lo <= hi:',
      '    mid = (lo + hi) // 2',
      '    if arr[mid] == target: return mid',
      '    if arr[mid] < target: lo = mid + 1',
      '    else: hi = mid - 1',
      '  # not found',
      '  return -1',
    ],
    cpp: [
      'int binarySearch(vector<int>& arr, int target) {',
      '  int lo = 0, hi = (int)arr.size() - 1;',
      '  while (lo <= hi) {',
      '    int mid = lo + (hi - lo) / 2;',
      '    if (arr[mid] == target) return mid;',
      '    if (arr[mid] < target) lo = mid + 1;',
      '    else hi = mid - 1;',
      '  }',
      '  return -1;',
      '}',
    ],
    java: [
      'int binarySearch(int[] arr, int target) {',
      '  int lo = 0, hi = arr.length - 1;',
      '  while (lo <= hi) {',
      '    int mid = lo + (hi - lo) / 2;',
      '    if (arr[mid] == target) return mid;',
      '    if (arr[mid] < target) lo = mid + 1;',
      '    else hi = mid - 1;',
      '  }',
      '  return -1;',
      '}',
    ],
    pseudo: [
      'fn binarySearch(arr, target):',
      '  lo = 0; hi = len(arr) - 1',
      '  while lo <= hi:',
      '    mid = floor((lo + hi) / 2)',
      '    if arr[mid] == target then return mid',
      '    if arr[mid] < target then lo = mid + 1',
      '    else hi = mid - 1',
      '  end while',
      '  return -1',
    ],
  },
  generateTrace: (target, customArray) => {
    const base =
      customArray && customArray.length >= 2
        ? [...customArray].sort((a, b) => a - b).slice(0, 12)
        : [3, 9, 14, 21, 28, 37, 45, 58, 72, 91];
    const arr = base;
    const steps: ArrayAlgorithmStep[] = [];
    let lo = 0;
    let hi = arr.length - 1;
    let probes = 0;

    const getDiscarded = (l: number, h: number) =>
      arr.map((_, i) => i).filter((i) => i < l || i > h);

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
        array: arr,
        pointers: opts?.pointers ?? { lo, hi },
        comparing: opts?.comparing ?? [],
        swapping: [],
        sorted: opts?.sorted ?? [],
        discarded: opts?.discarded ?? getDiscarded(lo, hi),
        foundIndex: opts?.foundIndex ?? null,
        metrics: {
          items: [
            { label: 'Target', value: target, tone: 'base' },
            { label: 'Probes', value: probes, tone: 'active' },
            { label: 'Window', value: Math.max(0, hi - lo + 1), tone: 'memo' },
          ],
        },
      });
    };

    push('EVAL', 2, `Initialize search bounds lo = 0, hi = ${hi} for target = ${target}`, {
      locals: { target, lo, hi },
      pointers: { lo, hi },
    });

    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      probes += 1;
      push('EVAL', 4, `Compute mid = floor((${lo} + ${hi}) / 2) = ${mid} (val = ${arr[mid]})`, {
        locals: { target, lo, mid, hi },
        pointers: { lo, mid, hi },
        comparing: [mid],
        expressionEval: `arr[${mid}] = ${arr[mid]}`,
      });

      if (arr[mid] === target) {
        push('COMPLETE', 5, `Found target ${target} at index ${mid}!`, {
          locals: { target, mid, found: true },
          pointers: { mid },
          sorted: [mid],
          foundIndex: mid,
          expressionEval: `return ${mid}`,
        });
        return steps;
      }

      if (arr[mid] < target) {
        lo = mid + 1;
        push('EVAL', 6, `${arr[mid]} < ${target}: discard left half → lo = ${lo}`, {
          locals: { target, lo, hi },
          pointers: { lo, hi },
          expressionEval: `lo = ${mid + 1}`,
        });
      } else {
        hi = mid - 1;
        push('EVAL', 7, `${arr[mid]} > ${target}: discard right half → hi = ${hi}`, {
          locals: { target, lo, hi },
          pointers: { lo, hi },
          expressionEval: `hi = ${mid - 1}`,
        });
      }
    }

    push('COMPLETE', 9, `Target ${target} not found in array (lo > hi) → return -1`, {
      locals: { target, found: false },
      pointers: {},
      discarded: arr.map((_, i) => i),
      expressionEval: 'return -1',
    });

    return steps;
  },
};
