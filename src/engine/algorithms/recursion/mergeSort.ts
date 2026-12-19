import { TraceRecorder } from '@/engine/trace/TraceRecorder';
import type { RecursionAlgorithmDef } from '@/engine/trace/types';

export const mergeSortAlgorithm: RecursionAlgorithmDef = {
  id: 'mergeSort',
  title: 'Merge Sort (Divide & Conquer)',
  shortTitle: 'Merge Sort',
  category: 'Divide & Conquer',
  tagline: 'Split array down to singletons, then merge sorted halves back up the tree',
  recurrence: 'T(n) = 2T(n/2) + O(n)',
  timeComplexity: 'O(n log n)',
  spaceComplexity: 'O(n) aux + O(log n) stack',
  realWorldUses: [
    'Stable external sorting & JavaScript/Python TimSort foundations',
    'Counting array inversions during the merge step',
    'Parallel MapReduce & divide-and-conquer pipeline design',
  ],
  keyInsight:
    'The recursion tree divides [l..r] in half down to single-element base cases (already sorted), then merges pairs bottom-up in O(n) per level.',
  paramLabel: 'Array Size (n)',
  minN: 4,
  maxN: 8,
  defaultInput: { n: 6, arrayInput: [38, 27, 43, 3, 9, 82] },
  code: {
    ts: [
      'function mergeSort(arr: number[], l: number, r: number) {',
      '  if (l >= r) return;',
      '  const mid = Math.floor((l + r) / 2);',
      '  mergeSort(arr, l, mid);',
      '  mergeSort(arr, mid + 1, r);',
      '  merge(arr, l, mid, r);',
      '}',
    ],
    py: [
      'def merge_sort(arr: list[int], l: int, r: int):',
      '  if l >= r: return',
      '  mid = (l + r) // 2',
      '  merge_sort(arr, l, mid)',
      '  merge_sort(arr, mid + 1, r)',
      '  merge(arr, l, mid, r)',
    ],
    cpp: [
      'void mergeSort(vector<int>& arr, int l, int r) {',
      '  if (l >= r) return;',
      '  int mid = l + (r - l) / 2;',
      '  mergeSort(arr, l, mid);',
      '  mergeSort(arr, mid + 1, r);',
      '  merge(arr, l, mid, r);',
      '}',
    ],
    java: [
      'void mergeSort(int[] arr, int l, int r) {',
      '  if (l >= r) return;',
      '  int mid = l + (r - l) / 2;',
      '  mergeSort(arr, l, mid);',
      '  mergeSort(arr, mid + 1, r);',
      '  merge(arr, l, mid, r);',
      '}',
    ],
    pseudo: [
      'fn mergeSort(arr, l, r):',
      '  if l >= r then return',
      '  mid = floor((l + r) / 2)',
      '  call mergeSort(arr, l, mid)',
      '  call mergeSort(arr, mid + 1, r)',
      '  merge sorted halves [l..mid] & [mid+1..r]',
    ],
  },
  generateTrace: ({ n, arrayInput }) => {
    const clampedN = Math.max(4, Math.min(8, Math.round(n)));
    const seed = [38, 27, 43, 3, 9, 82, 10, 54];
    const arr =
      arrayInput && arrayInput.length >= 2
        ? arrayInput.slice(0, 10)
        : seed.slice(0, clampedN);

    const rec = new TraceRecorder({
      type: 'mergeSort',
      array: [...arr],
      activeRange: [0, arr.length - 1],
      leftRange: null,
      rightRange: null,
      comparingIndices: [],
      mergedRange: null,
    });

    function sort(l: number, r: number, parentId: string | null, edgeLabel?: string) {
      const sliceText = `[${arr.slice(l, r + 1).join(',')}]`;
      const nodeId = rec.pushCall({
        parentId,
        label: `ms(${l}..${r})`,
        edgeLabel,
        line: 1,
        vars: { l, r, slice: sliceText },
        message: `Divide range [${l}..${r}] → ${sliceText}`,
        expressionEval: `l=${l}, r=${r}`,
      });

      rec.aux = {
        type: 'mergeSort',
        array: [...arr],
        activeRange: [l, r],
        leftRange: null,
        rightRange: null,
        comparingIndices: [],
        mergedRange: null,
      };

      rec.stepEval(nodeId, 2, `Check base case: is l (${l}) >= r (${r})?`, `${l} >= ${r} → ${l >= r}`);
      if (l >= r) {
        rec.markBaseAndReturn(
          nodeId,
          2,
          `[${arr[l]}]`,
          `Single element [${arr[l]}] at index ${l} is trivially sorted`
        );
        return;
      }

      const mid = Math.floor((l + r) / 2);
      rec.updateFrameVars(nodeId, { mid });
      rec.aux = {
        type: 'mergeSort',
        array: [...arr],
        activeRange: [l, r],
        leftRange: [l, mid],
        rightRange: [mid + 1, r],
        comparingIndices: [],
        mergedRange: null,
      };
      rec.stepEval(
        nodeId,
        3,
        `Compute midpoint mid = ${mid} → split into [${l}..${mid}] and [${mid + 1}..${r}]`,
        `mid = floor((${l} + ${r}) / 2) = ${mid}`
      );

      rec.stepEval(nodeId, 4, `Recurse left half [${l}..${mid}]`);
      sort(l, mid, nodeId, `${l}..${mid}`);

      rec.stepEval(nodeId, 5, `Recurse right half [${mid + 1}..${r}]`);
      sort(mid + 1, r, nodeId, `${mid + 1}..${r}`);

      // Merge step
      const leftPart = arr.slice(l, mid + 1);
      const rightPart = arr.slice(mid + 1, r + 1);
      let i = 0;
      let j = 0;
      let k = l;
      while (i < leftPart.length && j < rightPart.length) {
        if (leftPart[i] <= rightPart[j]) {
          arr[k++] = leftPart[i++];
        } else {
          arr[k++] = rightPart[j++];
        }
      }
      while (i < leftPart.length) arr[k++] = leftPart[i++];
      while (j < rightPart.length) arr[k++] = rightPart[j++];

      const mergedText = `[${arr.slice(l, r + 1).join(',')}]`;
      rec.aux = {
        type: 'mergeSort',
        array: [...arr],
        activeRange: [l, r],
        leftRange: [l, mid],
        rightRange: [mid + 1, r],
        comparingIndices: [],
        mergedRange: [l, r],
      };
      rec.stepEval(
        nodeId,
        6,
        `Merge [${leftPart.join(',')}] and [${rightPart.join(',')}] → ${mergedText}`,
        `merged = ${mergedText}`,
        'MOVE'
      );

      rec.returnCall(nodeId, 6, mergedText, `Sorted range [${l}..${r}] = ${mergedText}`);
    }

    sort(0, arr.length - 1, null);
    rec.aux = {
      type: 'mergeSort',
      array: [...arr],
      activeRange: null,
      leftRange: null,
      rightRange: null,
      comparingIndices: [],
      mergedRange: [0, arr.length - 1],
    };
    rec.complete(6, `Sorted array: [${arr.join(', ')}]`, `[${arr.join(', ')}]`);
    return rec.getSteps();
  },
};
