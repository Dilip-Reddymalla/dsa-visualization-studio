import { TraceRecorder } from '@/engine/trace/TraceRecorder';
import type { RecursionAlgorithmDef } from '@/engine/trace/types';

export const subsetsAlgorithm: RecursionAlgorithmDef = {
  id: 'subsets',
  title: 'Subsets (Power Set)',
  shortTitle: 'Subsets',
  category: 'Backtracking',
  tagline: 'Include vs Exclude binary decision tree with live path & power-set collection',
  recurrence: 'T(n) = 2T(n-1) + O(1)',
  timeComplexity: 'O(n · 2^n)',
  spaceComplexity: 'O(n) recursion path',
  realWorldUses: [
    'Combinatorial search, knapsack decisions & feature-subset selection',
    'Backtracking template: choose → explore → unchoose (pop)',
    'Generating power sets and bitmask enumeration equivalents',
  ],
  keyInsight:
    'At each index i, the recursion splits into two choices: Pick nums[i] (push to path, recurse, then pop on backtrack) or Skip nums[i]. Leaves at i === n collect each subset.',
  paramLabel: 'Set Size (n)',
  minN: 1,
  maxN: 4,
  defaultInput: { n: 3 },
  code: {
    ts: [
      'function dfs(i: number, path: number[]) {',
      '  if (i === nums.length) { res.push([...path]); return; }',
      '  path.push(nums[i]);',
      '  dfs(i + 1, path); // pick',
      '  path.pop();',
      '  dfs(i + 1, path); // skip',
      '}',
    ],
    py: [
      'def dfs(i: int, path: list[int]):',
      '  if i == len(nums): res.append(path[:]); return',
      '  path.append(nums[i])',
      '  dfs(i + 1, path) # pick',
      '  path.pop()',
      '  dfs(i + 1, path) # skip',
    ],
    cpp: [
      'void dfs(int i, vector<int>& path) {',
      '  if (i == nums.size()) { res.push_back(path); return; }',
      '  path.push_back(nums[i]);',
      '  dfs(i + 1, path); // pick',
      '  path.pop_back();',
      '  dfs(i + 1, path); // skip',
      '}',
    ],
    java: [
      'void dfs(int i, List<Integer> path) {',
      '  if (i == nums.length) { res.add(new ArrayList<>(path)); return; }',
      '  path.add(nums[i]);',
      '  dfs(i + 1, path); // pick',
      '  path.remove(path.size() - 1);',
      '  dfs(i + 1, path); // skip',
      '}',
    ],
    pseudo: [
      'fn dfs(i, path):',
      '  if i == len(nums) then collect(path); return',
      '  push nums[i] into path',
      '  call dfs(i + 1, path)  // pick',
      '  pop from path',
      '  call dfs(i + 1, path)  // skip',
    ],
  },
  generateTrace: ({ n, arrayInput }) => {
    const clampedN = Math.max(1, Math.min(4, Math.round(n)));
    const nums =
      arrayInput && arrayInput.length >= 1
        ? arrayInput.slice(0, 4)
        : Array.from({ length: clampedN }, (_, i) => i + 1);
    const current: number[] = [];
    const results: number[][] = [];

    const rec = new TraceRecorder({
      type: 'subsets',
      nums,
      index: 0,
      current: [],
      results: [],
    });

    function dfs(i: number, parentId: string | null, edgeLabel?: string) {
      const pathStr = `[${current.join(',')}]`;
      const nodeId = rec.pushCall({
        parentId,
        label: `dfs(${i}, ${pathStr})`,
        edgeLabel,
        line: 1,
        vars: { i, path: pathStr },
        message: `Enter dfs(i=${i}) with path = ${pathStr}`,
        expressionEval: `i = ${i}, path = ${pathStr}`,
      });

      rec.aux = {
        type: 'subsets',
        nums,
        index: i,
        current: [...current],
        results: results.map((r) => [...r]),
      };

      rec.stepEval(nodeId, 2, `Check leaf: is i (${i}) === ${nums.length}?`, `${i} === ${nums.length} → ${i === nums.length}`);

      if (i === nums.length) {
        results.push([...current]);
        rec.aux = {
          type: 'subsets',
          nums,
          index: i,
          current: [...current],
          results: results.map((r) => [...r]),
          decision: 'collect',
        };
        rec.markBaseAndReturn(
          nodeId,
          2,
          pathStr,
          `Leaf reached! Collect subset ${pathStr}`,
          `res.push(${pathStr})`
        );
        return;
      }

      // Pick branch
      current.push(nums[i]);
      rec.aux = {
        type: 'subsets',
        nums,
        index: i,
        current: [...current],
        results: results.map((r) => [...r]),
        decision: 'pick',
      };
      rec.stepEval(
        nodeId,
        3,
        `Pick nums[${i}] = ${nums[i]} → path becomes [${current.join(',')}]`,
        `path.push(${nums[i]})`
      );

      rec.stepEval(nodeId, 4, `Explore PICK branch: dfs(${i + 1}, [${current.join(',')}])`);
      dfs(i + 1, nodeId, `+${nums[i]}`);

      // Backtrack
      const popped = current.pop();
      rec.aux = {
        type: 'subsets',
        nums,
        index: i,
        current: [...current],
        results: results.map((r) => [...r]),
        decision: 'skip',
      };
      rec.stepEval(
        nodeId,
        5,
        `Backtrack: pop ${popped} → path restored to [${current.join(',')}]`,
        `path.pop() → ${popped}`
      );

      // Skip branch
      rec.stepEval(nodeId, 6, `Explore SKIP branch: dfs(${i + 1}, [${current.join(',')}])`);
      dfs(i + 1, nodeId, `skip ${nums[i]}`);

      rec.returnCall(nodeId, 6, 'done', `Finished both choices at index ${i}`);
    }

    dfs(0, null);
    rec.complete(
      6,
      `Generated all ${results.length} subsets (2^${clampedN})`,
      `Total subsets: ${results.length}`
    );
    return rec.getSteps();
  },
};
