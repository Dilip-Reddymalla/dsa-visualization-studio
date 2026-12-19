export type DsaCategoryId =
  | 'recursion'
  | 'linear'
  | 'sorting'
  | 'hashing'
  | 'trees'
  | 'graphs'
  | 'dp'
  | 'strings'
  | 'geometry';

export interface DsaCategoryMeta {
  id: DsaCategoryId;
  label: string;
  description: string;
}

export const DSA_CATEGORIES: DsaCategoryMeta[] = [
  {
    id: 'recursion',
    label: 'Recursion & Backtracking',
    description: 'Call trees, LIFO frames, memoization & constraint pruning',
  },
  {
    id: 'linear',
    label: 'Arrays, Stacks & Queues',
    description: 'Two pointers, sliding windows, linked lists & monotonic stacks',
  },
  {
    id: 'sorting',
    label: 'Sorting & Searching',
    description: 'Divide-and-conquer, partitioning, heaps & binary search',
  },
  {
    id: 'trees',
    label: 'Trees & Hierarchies',
    description: 'BST, AVL rotations, heaps, tries, segment trees & DSU',
  },
  {
    id: 'graphs',
    label: 'Graphs & Pathfinding',
    description: 'BFS, DFS, Dijkstra, topological sort, MST & A* grids',
  },
  {
    id: 'dp',
    label: 'Dynamic Programming',
    description: 'Tabulation, memoization DAGs, knapsack & sequence alignment',
  },
  {
    id: 'hashing',
    label: 'Hashing & Caching',
    description: 'Open addressing, chaining, Bloom filters & LRU/LFU caches',
  },
  {
    id: 'strings',
    label: 'Strings & Bitwise',
    description: 'KMP prefix tables, Rabin-Karp rolling hash & bitmasks',
  },
  {
    id: 'geometry',
    label: 'Geometry & Spatial',
    description: 'Convex hull, sweep line, quadtrees & KD-trees',
  },
];

export type RendererKind =
  | 'recursion'
  | 'array'
  | 'stack'
  | 'bst'
  | 'graph'
  | 'dp'
  | 'roadmap';

export interface DsaConceptEntry {
  id: string;
  title: string;
  shortTitle: string;
  category: DsaCategoryId;
  renderer: RendererKind;
  status: 'live' | 'roadmap';
  tagline: string;
  timeComplexity: string;
  spaceComplexity: string;
  keyInsight: string;
  realWorldUses: string[];
}

export const DSA_CATALOG: DsaConceptEntry[] = [
  // 1. Recursion & Backtracking (6 Live)
  {
    id: 'fibonacci',
    title: 'Fibonacci (Naive vs Memoized)',
    shortTitle: 'Fibonacci',
    category: 'recursion',
    renderer: 'recursion',
    status: 'live',
    tagline: 'Compare exponential branching against O(1) memoization cache hits',
    timeComplexity: 'O(2^n) / O(n) memo',
    spaceComplexity: 'O(n)',
    keyInsight: 'Overlapping subtrees collapse into a linear chain once cached.',
    realWorldUses: ['Intro to DP memoization', 'Call tree explosion diagnostics'],
  },
  {
    id: 'factorial',
    title: 'Factorial (Linear Stack)',
    shortTitle: 'Factorial',
    category: 'recursion',
    renderer: 'recursion',
    status: 'live',
    tagline: 'Watch LIFO stack frames build downward and multiply on unwind',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(n)',
    keyInsight: 'Deferred operations wait on the stack until the base case returns.',
    realWorldUses: ['Stack frame mechanics', 'Combinatorics & permutations'],
  },
  {
    id: 'hanoi',
    title: 'Tower of Hanoi',
    shortTitle: 'Tower of Hanoi',
    category: 'recursion',
    renderer: 'recursion',
    status: 'live',
    tagline: '2-branch recursion synchronized with a live 3-peg animated disk stage',
    timeComplexity: 'O(2^n)',
    spaceComplexity: 'O(n)',
    keyInsight: 'Decompose n disks into moving n-1 to aux, 1 to dst, then n-1 onto dst.',
    realWorldUses: ['Inductive reasoning', 'Recursive state-space decomposition'],
  },
  {
    id: 'subsets',
    title: 'Subsets (Power Set)',
    shortTitle: 'Subsets',
    category: 'recursion',
    renderer: 'recursion',
    status: 'live',
    tagline: 'Pick vs Skip binary decision tree with live path backtracking',
    timeComplexity: 'O(n · 2^n)',
    spaceComplexity: 'O(n)',
    keyInsight: 'Choose → Explore → Unchoose (pop) cleanly explores all 2^n states.',
    realWorldUses: ['Combinatorial search', 'Feature & subset enumeration'],
  },
  {
    id: 'mergeSort',
    title: 'Merge Sort (Divide & Conquer)',
    shortTitle: 'Merge Sort',
    category: 'recursion',
    renderer: 'recursion',
    status: 'live',
    tagline: 'Split array down to singletons, then merge sorted halves upward',
    timeComplexity: 'O(n log n)',
    spaceComplexity: 'O(n)',
    keyInsight: 'Log-depth recursion tree with O(n) linear merge work per level.',
    realWorldUses: ['Stable external sorting', 'Inversion counting'],
  },
  {
    id: 'nQueens',
    title: 'N-Queens Backtracking',
    shortTitle: 'N-Queens',
    category: 'recursion',
    renderer: 'recursion',
    status: 'live',
    tagline: 'Constraint satisfaction with live chessboard and pruned conflict branches',
    timeComplexity: 'O(n!)',
    spaceComplexity: 'O(n)',
    keyInsight: 'Pruning attacked columns/diagonals eliminates huge invalid subtrees.',
    realWorldUses: ['CSP & SAT solvers', 'Resource conflict scheduling'],
  },

  // 2. Sorting & Searching (Live + Roadmap)
  {
    id: 'quickSort',
    title: 'QuickSort (Lomuto Partition)',
    shortTitle: 'QuickSort',
    category: 'sorting',
    renderer: 'array',
    status: 'live',
    tagline: 'In-place pivot partitioning with live i/j pointers & swap animations',
    timeComplexity: 'O(n log n) avg',
    spaceComplexity: 'O(log n)',
    keyInsight: 'Every partition places the pivot into its exact final sorted index.',
    realWorldUses: ['In-place system sorts', 'Quickselect kth-order statistics'],
  },
  {
    id: 'binarySearch',
    title: 'Binary Search',
    shortTitle: 'Binary Search',
    category: 'sorting',
    renderer: 'array',
    status: 'live',
    tagline: 'Halve sorted search space with low, mid, and high pointer tracking',
    timeComplexity: 'O(log n)',
    spaceComplexity: 'O(1)',
    keyInsight: 'Monotonic predicate eliminates half the remaining elements every step.',
    realWorldUses: ['Database index lookups', 'Binary search on answer'],
  },
  {
    id: 'heapSort',
    title: 'Heap Sort',
    shortTitle: 'Heap Sort',
    category: 'sorting',
    renderer: 'roadmap',
    status: 'roadmap',
    tagline: 'Max-heapify array in-place and extract maximum elements sequentially',
    timeComplexity: 'O(n log n)',
    spaceComplexity: 'O(1)',
    keyInsight: 'Implicit binary tree stored directly inside array indices 2i+1, 2i+2.',
    realWorldUses: ['Guaranteed O(n log n) worst-case sorting', 'Embedded systems'],
  },

  // 3. Linear Structures (Live + Roadmap)
  {
    id: 'monotonicStack',
    title: 'Monotonic Stack (Next Greater)',
    shortTitle: 'Monotonic Stack',
    category: 'linear',
    renderer: 'stack',
    status: 'live',
    tagline: 'Maintain a decreasing stack to resolve Next Greater Elements in O(n)',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(n)',
    keyInsight: 'Each index is pushed once and popped at most once — amortized O(1).',
    realWorldUses: ['Stock span & daily temperatures', 'Largest rectangle in histogram'],
  },
  {
    id: 'slidingWindow',
    title: 'Sliding Window & Two Pointers',
    shortTitle: 'Sliding Window',
    category: 'linear',
    renderer: 'roadmap',
    status: 'roadmap',
    tagline: 'Expand right & shrink left pointers to maintain subarray invariants',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
    keyInsight: 'Avoids nested O(n²) loops by reusing window state incrementally.',
    realWorldUses: ['Rate limiters', 'Longest substring without repeating chars'],
  },
  {
    id: 'linkedList',
    title: 'Linked List & Cycle Detection',
    shortTitle: 'Linked List',
    category: 'linear',
    renderer: 'roadmap',
    status: 'roadmap',
    tagline: 'Pointer rewiring, in-place reversal & Floyd slow/fast pointers',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
    keyInsight: 'Reversing pointers needs only prev, curr, and next references.',
    realWorldUses: ['LRU cache nodes', 'OS process queues'],
  },

  // 4. Trees & Hierarchies
  {
    id: 'bst',
    title: 'Binary Search Tree (Insert & Search)',
    shortTitle: 'BST Operations',
    category: 'trees',
    renderer: 'bst',
    status: 'live',
    tagline: 'Step-by-step ordered insertion & search path traversal on a live SVG tree',
    timeComplexity: 'O(h) / O(log n) avg',
    spaceComplexity: 'O(h)',
    keyInsight: 'Every comparison eliminates either the entire left or right subtree.',
    realWorldUses: ['Ordered maps & sets', 'Range indexing foundations'],
  },
  {
    id: 'avlTree',
    title: 'AVL Self-Balancing Rotations',
    shortTitle: 'AVL Tree',
    category: 'trees',
    renderer: 'roadmap',
    status: 'roadmap',
    tagline: 'LL, RR, LR & RL tree rotations maintaining balance factor |bf| <= 1',
    timeComplexity: 'O(log n)',
    spaceComplexity: 'O(n)',
    keyInsight: 'Local pointer rotations restore O(log n) height without rebuilding.',
    realWorldUses: ['In-memory ordered dictionaries', 'Database index trees'],
  },
  {
    id: 'trie',
    title: 'Trie (Prefix Tree)',
    shortTitle: 'Trie',
    category: 'trees',
    renderer: 'roadmap',
    status: 'roadmap',
    tagline: 'Character-by-character branching for instant prefix autocomplete',
    timeComplexity: 'O(L)',
    spaceComplexity: 'O(total chars)',
    keyInsight: 'Shared prefixes compress dictionary lookup independent of word count.',
    realWorldUses: ['Search autocomplete', 'IP routing longest-prefix match'],
  },
  {
    id: 'segmentTree',
    title: 'Segment Tree & Lazy Propagation',
    shortTitle: 'Segment Tree',
    category: 'trees',
    renderer: 'roadmap',
    status: 'roadmap',
    tagline: 'Range sum/min queries and point/range updates in logarithmic time',
    timeComplexity: 'O(log n)',
    spaceComplexity: 'O(n)',
    keyInsight: 'Binary decomposition covers any [L..R] range with at most 2·log₂(n) nodes.',
    realWorldUses: ['Competitive range queries', 'Time-series analytics'],
  },

  // 5. Graphs & Pathfinding
  {
    id: 'bfsGraph',
    title: 'BFS Shortest Path (Unweighted Graph)',
    shortTitle: 'Graph BFS',
    category: 'graphs',
    renderer: 'graph',
    status: 'live',
    tagline: 'Level-order wavefront traversal with live FIFO Queue & distance map',
    timeComplexity: 'O(V + E)',
    spaceComplexity: 'O(V)',
    keyInsight: 'Expanding nodes in FIFO order guarantees first visit equals shortest hops.',
    realWorldUses: ['Social network degrees', 'Shortest unweighted routing'],
  },
  {
    id: 'dijkstra',
    title: 'Dijkstra Weighted Shortest Path',
    shortTitle: 'Dijkstra',
    category: 'graphs',
    renderer: 'roadmap',
    status: 'roadmap',
    tagline: 'Priority-queue greedy edge relaxation on weighted graphs & grids',
    timeComplexity: 'O((V + E) log V)',
    spaceComplexity: 'O(V)',
    keyInsight: 'Popping the smallest settled distance finalizes shortest paths greedily.',
    realWorldUses: ['GPS navigation', 'OSPF network routing'],
  },
  {
    id: 'astarGrid',
    title: 'A* Heuristic Grid Pathfinding',
    shortTitle: 'A* Pathfinding',
    category: 'graphs',
    renderer: 'roadmap',
    status: 'roadmap',
    tagline: 'Interactive maze painting with f(n) = g(n) + h(n) heuristic guidance',
    timeComplexity: 'O(E log V)',
    spaceComplexity: 'O(V)',
    keyInsight: 'Admissible heuristics steer search directly toward the goal.',
    realWorldUses: ['Game AI navigation meshes', 'Robotics path planning'],
  },

  // 6. Dynamic Programming
  {
    id: 'coinChangeDp',
    title: 'Coin Change (1D Bottom-Up DP)',
    shortTitle: 'Coin Change DP',
    category: 'dp',
    renderer: 'dp',
    status: 'live',
    tagline: 'Tabulation table with live predecessor dependency arcs & optimal choices',
    timeComplexity: 'O(amount · coins)',
    spaceComplexity: 'O(amount)',
    keyInsight: 'dp[a] = min(dp[a], 1 + dp[a - coin]) reuses solved smaller amounts.',
    realWorldUses: ['Resource optimization', 'Change-making & knapsack variants'],
  },
  {
    id: 'knapsack',
    title: '0/1 Knapsack (2D Table)',
    shortTitle: '0/1 Knapsack',
    category: 'dp',
    renderer: 'roadmap',
    status: 'roadmap',
    tagline: '2D matrix include/exclude transitions and optimal item reconstruction',
    timeComplexity: 'O(n · W)',
    spaceComplexity: 'O(n · W)',
    keyInsight: 'Each cell compares skipping item i vs taking it plus remaining capacity.',
    realWorldUses: ['Budget & portfolio allocation', 'Cargo loading optimization'],
  },

  // 7. Hashing & Caching
  {
    id: 'lruCache',
    title: 'LRU Cache (HashMap + Doubly Linked List)',
    shortTitle: 'LRU Cache',
    category: 'hashing',
    renderer: 'roadmap',
    status: 'roadmap',
    tagline: 'O(1) key lookup paired with O(1) recency promotion & tail eviction',
    timeComplexity: 'O(1)',
    spaceComplexity: 'O(capacity)',
    keyInsight: 'Combining a hash map with doubly-linked pointers gives O(1) get & put.',
    realWorldUses: ['CPU/browser caches', 'Redis & CDN eviction policies'],
  },
  {
    id: 'hashTable',
    title: 'Hash Table (Chaining vs Probing)',
    shortTitle: 'Hash Table',
    category: 'hashing',
    renderer: 'roadmap',
    status: 'roadmap',
    tagline: 'Watch hash collisions resolve via buckets or linear/quadratic probing',
    timeComplexity: 'O(1) avg',
    spaceComplexity: 'O(n)',
    keyInsight: 'Load factor control and uniform hashing prevent clustering.',
    realWorldUses: ['Symbol tables', 'In-memory key-value stores'],
  },

  // 8. Strings & Bitwise
  {
    id: 'kmp',
    title: 'KMP Pattern Matching (LPS Table)',
    shortTitle: 'KMP Search',
    category: 'strings',
    renderer: 'roadmap',
    status: 'roadmap',
    tagline: 'Zero-backtrack string search guided by Longest Prefix Suffix fallbacks',
    timeComplexity: 'O(n + m)',
    spaceComplexity: 'O(m)',
    keyInsight: 'On mismatch, LPS jumps to the longest border instead of restarting at 0.',
    realWorldUses: ['Text editors & grep', 'DNA motif matching'],
  },

  // 9. Geometry & Spatial
  {
    id: 'convexHull',
    title: 'Convex Hull (Graham Scan)',
    shortTitle: 'Convex Hull',
    category: 'geometry',
    renderer: 'roadmap',
    status: 'roadmap',
    tagline: 'Polar angle sort + counter-clockwise stack turn tests on 2D points',
    timeComplexity: 'O(n log n)',
    spaceComplexity: 'O(n)',
    keyInsight: 'Pop points creating clockwise turns until the outer boundary stays convex.',
    realWorldUses: ['Collision detection', 'GIS spatial bounding polygons'],
  },
];

export const DSA_CONCEPT_MAP: Record<string, DsaConceptEntry> = Object.fromEntries(
  DSA_CATALOG.map((item) => [item.id, item])
);
