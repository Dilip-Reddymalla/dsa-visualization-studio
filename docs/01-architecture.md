# Frontend-Only DSA Visualization Studio — Selected Architecture

> **Goal:** A 100% client-side, zero-backend interactive studio capable of visualizing **all Data Structures & Algorithms (DSA)** concepts at 60 FPS with deterministic time-travel debugging, synchronized multi-language code tracing, custom input/sandbox execution, and themeable design-engineered micro-interactions.

---

## 1. Architectural Principles

1. **Zero-Backend / Pure Static Frontend**
   - Runs completely in the browser (deployable as static files on GitHub Pages, Cloudflare Pages, or Vercel, and installable as an offline-first PWA).
   - Shareable scenarios encoded directly in compressed URL hash state (`lz-string` / Base64URL) + `localStorage` / `IndexedDB` for saved presets and custom graphs.
2. **Decoupled "Trace-Tape" Execution Model (Not Direct-to-DOM)**
   - Algorithms **never** mutate React state or animate DOM elements directly inside loops.
   - Instead, pure TypeScript algorithm generators emit an immutable **Execution Trace Tape (`TraceStep[]`)** containing state diffs, active pseudocode line numbers, variable watches, and operation counters.
   - Benefits: instant **Play / Pause / Step Forward / Step Backward / Timeline Scrubbing / 0.25x–10x Speed / Side-by-Side Race Mode**.
3. **Web Worker Compute & Safe Sandboxing**
   - Heavy inputs (e.g., 5,000-bar sorts, 150×150 pathfinding mazes, `elkjs` graph layout) and user-edited custom JS/TS code run inside isolated **Web Workers** (via `Comlink` or typed `postMessage`).
   - Infinite loops in user code are safely terminated via worker timeout without freezing the main UI thread.
4. **Multi-Engine Rendering Adapter Layer**
   - No single rendering technology is optimal for every DSA topic. The studio routes each concept to the best-fit 60 FPS renderer while sharing a unified theme token system and playback controller.

---

## 2. Selected Core Tech Stack

| Layer | Selected Technology | Why It Was Selected |
| :--- | :--- | :--- |
| **App Framework & Bundler** | **Vite + React 19 + TypeScript (Strict)** | Instant HMR, zero server lock-in, tiny static build (`dist/`), effortless Web Worker bundling. *(Alternative: Next.js static export if per-algorithm SEO routes are required).* |
| **Routing** | **TanStack Router** (or React Router v7) | Type-safe search/hash params for deep-linking algorithm state, seeds, and themes. |
| **State Management** | **Zustand** + Trace Tape Ring Buffer | Minimal re-renders; keeps 60 FPS timeline scrubbing decoupled from React component trees. |
| **UI System & Styling** | **Tailwind CSS v4 + shadcn/ui + Radix UI + Floating UI** | Accessible primitives, zero-runtime CSS variable theming (`tweakcn`-ready), crisp popovers/tooltips. |
| **UI Motion & Feedback** | **Motion (`motion/react`) + Sonner + Lucide** | Shared-element `layoutId` transitions, spring physics, stacked toast notifications, consistent iconography. |
| **Tree & Graph Layout** | **d3-hierarchy + elkjs + @xyflow/react** | `d3-hierarchy` for strict trees (BST/AVL/Trie/Segment), `elkjs` for cyclic/directed graphs, `@xyflow/react` for interactive node-edge editing. |
| **High-Density 2D Rendering** | **HTML5 Canvas 2D / PixiJS (`pixi.js`)** | 60 FPS rendering for 500–5,000+ sorting bars, large A*/Dijkstra grids, Quadtrees, and geometry sweeps. |
| **3D / Shader Showcase** | **Three.js (`@react-three/fiber`) + GSAP** | Optional 3D mode (Octrees, 3D graphs, landing flythrough/hyperspace showcase) + complex timeline choreography. |
| **Code & Tracing Panel** | **CodeMirror 6 (`@uiw/react-codemirror`) + Shiki** | Lightweight editor for custom input/code + crisp syntax-highlighted line-by-line execution tracer. |
| **Testing & Component Lab** | **Storybook + Vitest + Playwright** | Isolated theme/state testing in Storybook; unit tests for trace determinism; Playwright for visual & keyboard E2E checks. |

---

## 3. High-Level System Architecture

```text
+-----------------------------------------------------------------------------------+
|                              DSA STUDIO SHELL (React + Radix + shadcn/ui)         |
|  Command Palette (Cmd+K) | Theme Switcher | Layout Splitters | Floating Controls   |
+-----------------------------------------------------------------------------------+
           |                                      |                         |
           v                                      v                         v
+-------------------------+        +--------------------------+    +----------------+
|   PLAYBACK CONTROLLER   |        |  SYNCHRONIZED INSPECTOR  |    | URL / STORAGE  |
|  Play / Pause / Scrub   |<------>|  - Highlighted Code Line |    | - lz-string    |
|  Step +/- | Speed (x)   |        |  - Call Stack & Vars     |    | - IndexedDB    |
|  Compare Mode (A vs B)  |        |  - Big-O & Op Counters   |    | - JSON Export  |
+-------------------------+        +--------------------------+    +----------------+
           |
           v
+-----------------------------------------------------------------------------------+
|                        EXECUTION & TRACE ENGINE (Web Worker)                      |
|  Pure TS Algorithm Registry -> Deterministic TraceStep[] (Snapshots + Diff Ops)   |
|  Ops: COMPARE | SWAP | WRITE | VISIT | RELAX | ROTATE | SPLIT | PUSH | POP        |
+-----------------------------------------------------------------------------------+
           |
           v
+-----------------------------------------------------------------------------------+
|                         MULTI-ENGINE RENDERER ADAPTER LAYER                       |
|  +------------------+  +-------------------+  +---------------+  +-------------+  |
|  | Engine A:        |  | Engine B:         |  | Engine C:     |  | Engine D:   |  |
|  | DOM + Motion     |  | SVG + D3/ELK/     |  | Canvas 2D /   |  | Three.js /  |  |
|  | (layoutId)       |  | XYFlow            |  | PixiJS        |  | R3F + GLSL  |  |
|  +------------------+  +-------------------+  +---------------+  +-------------+  |
|  Arrays, LinkedLists,  Trees, AVL, RB-Tree,   Large Sorts,      3D Showcase,     |
|  Stacks, Queues, DP,   Tries, Segment Tree,   Pathfinding Grid, Hyperspace/3D    |
|  Hash Tables, Strings  Graphs, Flow, DSU      Quadtree, Geo     Spatial Modes    |
+-----------------------------------------------------------------------------------+
```

---

## 4. Complete DSA Coverage & Renderer Mapping

| DSA Category | Concepts Covered | Selected Renderer | Key Visual & Interactive Mechanics |
| :--- | :--- | :--- | :--- |
| **Linear Structures** | Arrays, Dynamic Arrays, Singly/Doubly/Circular Linked Lists, Stacks, Queues, Deques, Monotonic Stack/Queue | **Engine A (DOM + Motion)** + SVG Pointer Overlay | `layoutId` element slides, curved SVG next/prev pointers, capacity doubling ghost frames, push/pop spring physics. |
| **Hashing & Caching** | Hash Tables (Chaining, Linear/Quadratic/Double Hashing, Robin Hood), Bloom Filter, LRU & LFU Cache | **Engine A (DOM + Motion)** | Live hash function pipeline animation (`key -> hash() -> index`), collision probe arcs, O(1) doubly-linked list + map sync for LRU. |
| **Sorting & Searching** | Bubble, Selection, Insertion, Merge, Quick, Heap, Counting, Radix, TimSort, Binary Search, Lower/Upper Bound | **Engine A** (N ≤ 40) / **Engine C (Canvas/Pixi)** (N > 40) | Dual-mode: detailed numbered blocks with swap arcs at low N; 60 FPS high-bar / scatter-dot / audio-pitch mode at high N. |
| **Trees & Hierarchies** | BST, AVL (LL/RR/LR/RL rotations), Red-Black, Splay, B-Tree / B+ Tree, Trie / Radix Tree, Heap / Priority Queue, Segment Tree, Fenwick (BIT) | **Engine B (SVG + `d3-hierarchy` + Motion)** | Smooth node interpolation on tree rotations, range-highlight brackets for Segment Trees, bit-prefix overlay for Fenwick trees. |
| **Disjoint Set (DSU)** | Union by Rank/Size, Path Compression | **Engine B (SVG + `d3-hierarchy` / `@xyflow/react`)** | Animated edge rewiring directly to root during `find()` path compression. |
| **Graphs & Network Flow** | BFS, DFS, Topological Sort (Kahn's), Dijkstra, Bellman-Ford, Floyd-Warshall, A*, Prim, Kruskal, Tarjan SCC / Bridges, Max Flow (Edmonds-Karp / Dinic) | **Engine B (`@xyflow/react` + `elkjs`)** + **Engine C (Canvas/Pixi)** for grids | Interactive node/edge drawing, live frontier queue/PQ sidebar, edge relaxation pulses, residual capacity bars for Max Flow. |
| **Pathfinding Grids** | BFS, DFS, Dijkstra, A* (Manhattan/Euclidean/Chebyshev), JPS, Recursive Backtracker & Prim Maze Gen | **Engine C (Canvas 2D / PixiJS)** | Click-and-drag wall/weight painting, real-time heuristic `f = g + h` cell inspector on hover, wave propagation shader/tint. |
| **Dynamic Programming** | Fibonacci/Memo DAG, 0/1 & Unbounded Knapsack, LCS, Edit Distance, Coin Change, Matrix Chain, Bitmask DP | **Engine A (Grid DOM + Motion)** + **Engine B (DAG Overlay)** | Hovering a DP cell highlights the exact predecessor cells & transition formula arrows (`dp[i-1][j]`, `dp[i][j-1]`). |
| **Recursion & Backtracking** | Call Stack + Recursion Tree, N-Queens, Sudoku, Permutations, Subsets, Tower of Hanoi | **Split View: Engine A (Stack) + Engine B (`d3-hierarchy` Tree)** | Synchronized call stack frame push/pop alongside live pruning (`X`) branches in the recursion tree and board state. |
| **Strings & Bitwise** | KMP (LPS table), Z-Algorithm, Rabin-Karp Rolling Hash, Suffix Automaton, Bitmask Ops | **Engine A (DOM + Motion)** + SVG Match Brackets | Sliding pattern alignment track, LPS fallback jump arcs, binary bit-toggle inspector. |
| **Computational Geometry** | Convex Hull (Graham Scan / Andrew's Monotone), Closest Pair, Sweep Line, Quadtree / KD-Tree | **Engine C (Canvas 2D)** / **Engine D (Three.js for 3D Octree)** | Interactive point placement, rotating polar sweep line, bounding-box subdivision fades. |

---

## 5. Canonical Algorithm Plugin Interface (TypeScript)

Every algorithm module conforms to one strict contract so adding new DSA visualizers requires zero boilerplate in the playback or inspector UI:

```ts
export type TraceOpType =
  | 'COMPARE'
  | 'SWAP'
  | 'WRITE'
  | 'VISIT'
  | 'RELAX_EDGE'
  | 'ROTATE_TREE'
  | 'PUSH_FRAME'
  | 'POP_FRAME'
  | 'MARK_FOUND'
  | 'PRUNE';

export interface TraceStep<TState = unknown> {
  stepIndex: number;
  op: TraceOpType;
  line: number; // Synchronized pseudocode/code line
  message: string; // Plain-English step narration
  highlights: Record<string, 'active' | 'compare' | 'pivot' | 'sorted' | 'visited' | 'error'>;
  variables: Record<string, string | number | boolean>;
  metrics: {
    comparisons: number;
    writesOrSwaps: number;
    auxiliarySpace: number;
  };
  snapshot: TState; // Immutable or structural-shared state for instant O(1) backward scrub
}

export interface AlgorithmModule<TInput, TState> {
  id: string;
  title: string;
  category: string;
  renderer: 'dom-motion' | 'svg-tree' | 'xyflow-graph' | 'canvas-grid' | 'three-3d';
  complexity: { timeBest: string; timeAvg: string; timeWorst: string; space: string };
  presets: Array<{ label: string; input: TInput }>;
  generateTrace: (input: TInput) => TraceStep<TState>[];
}
```

---

## 6. Recommended Folder Structure

```text
src/
├── app/                      # Routes, command palette, layout shell, error boundaries
├── engine/
│   ├── trace/                # TraceStep types, playback clock, ring buffer, URL serializer
│   ├── workers/              # Comlink Web Worker pool (heavy trace + user code sandbox)
│   └── algorithms/           # Pure TS algorithm modules grouped by DSA category
│       ├── linear/
│       ├── sorting/
│       ├── trees/
│       ├── graphs/
│       ├── dp/
│       ├── strings/
│       └── geometry/
├── renderers/
│   ├── dom-motion/           # Arrays, LinkedLists, HashTables, DP matrices
│   ├── svg-tree/             # d3-hierarchy + Motion trees (AVL, RB, Trie, Segment)
│   ├── xyflow-graph/         # elkjs + @xyflow/react interactive graphs
│   ├── canvas-grid/          # PixiJS / Canvas 2D pathfinding & large sorting
│   └── three-3d/             # R3F 3D spatial / showcase scenes
├── components/
│   ├── ui/                   # shadcn/ui + Radix primitives
│   ├── motion/               # Curated micro-effect primitives (reduced-motion safe)
│   ├── inspector/            # Code tracer, call stack, variable watch, Big-O chart
│   └── playback/             # Play/pause/scrub dock, step narrator, race compare bar
├── styles/
│   ├── tokens.css            # Semantic CSS variables (--dsa-active, --dsa-compare, etc.)
│   └── themes/               # Manim, Catppuccin, Tokyo Night, Kanagawa, Rosé Pine, Geist...
└── stories/                  # Storybook stories for every renderer & theme matrix
```
