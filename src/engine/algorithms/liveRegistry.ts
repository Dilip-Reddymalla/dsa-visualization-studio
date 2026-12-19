import { bfsGraphConcept } from './graphs/bfsGraph';
import { coinChangeDpConcept } from './dp/coinChangeDp';
import { monotonicStackConcept } from './linear/monotonicStack';
import { binarySearchConcept } from './sorting/binarySearch';
import { quickSortConcept } from './sorting/quickSort';
import { bstConcept } from './trees/bst';
import type { LiveConceptDefinition } from '@/engine/trace/studioTypes';

export const NON_RECURSION_CONCEPT_MAP: Record<string, LiveConceptDefinition> = {
  quickSort: quickSortConcept,
  binarySearch: binarySearchConcept,
  monotonicStack: monotonicStackConcept,
  bst: bstConcept,
  bfsGraph: bfsGraphConcept,
  coinChangeDp: coinChangeDpConcept,
};
