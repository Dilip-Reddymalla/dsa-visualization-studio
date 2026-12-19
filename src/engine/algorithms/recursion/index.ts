import { factorialAlgorithm } from './factorial';
import { fibonacciAlgorithm } from './fibonacci';
import { hanoiAlgorithm } from './hanoi';
import { mergeSortAlgorithm } from './mergeSort';
import { nQueensAlgorithm } from './nQueens';
import { subsetsAlgorithm } from './subsets';
import type { RecursionAlgorithmDef } from '@/engine/trace/types';

export const RECURSION_ALGORITHMS: RecursionAlgorithmDef[] = [
  fibonacciAlgorithm,
  factorialAlgorithm,
  hanoiAlgorithm,
  subsetsAlgorithm,
  mergeSortAlgorithm,
  nQueensAlgorithm,
];

export const RECURSION_ALGORITHM_MAP: Record<
  RecursionAlgorithmDef['id'],
  RecursionAlgorithmDef
> = {
  fibonacci: fibonacciAlgorithm,
  factorial: factorialAlgorithm,
  hanoi: hanoiAlgorithm,
  subsets: subsetsAlgorithm,
  mergeSort: mergeSortAlgorithm,
  nQueens: nQueensAlgorithm,
};
