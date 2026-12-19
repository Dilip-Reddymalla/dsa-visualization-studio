import {
  SANDBOX_ADAPTER_MAP,
  getSandboxAdapter,
} from './adapters';
import type { SandboxLanguage } from './types';

export type { SandboxLanguage };

export interface SingleSandboxExample {
  inputJson: string;
  code: Record<SandboxLanguage, string>;
}

export const SANDBOX_EXAMPLE: SingleSandboxExample = {
  inputJson: `{
  "arr": [4, 9, 2, 15, 7]
}`,
  code: {
    js: SANDBOX_ADAPTER_MAP.js.exampleCode,
    py: SANDBOX_ADAPTER_MAP.py.exampleCode,
    cpp: SANDBOX_ADAPTER_MAP.cpp.exampleCode,
    java: SANDBOX_ADAPTER_MAP.java.exampleCode,
  },
};

export interface MultiLangTemplate {
  id: string;
  label: string;
  description: string;
  inputJson: string;
  code: Record<SandboxLanguage, string>;
}

export const CUSTOM_TEMPLATES: MultiLangTemplate[] = [
  {
    id: 'fast-pow',
    label: 'Fast Power (O(log n))',
    description: 'Divide-and-conquer exponentiation with call tree & stack frames',
    inputJson: `{
  "x": 2,
  "n": 6
}`,
    code: {
      js: `function fastPow(x: number, n: number): number {
  if (n === 0) return 1;
  const half = fastPow(x, Math.floor(n / 2));
  if (n % 2 === 0) {
    return half * half;
  }
  return x * half * half;
}

const ans = fastPow(input.x, input.n);
log("Result =", ans);`,
      py: `def fastPow(x: int, n: int) -> int:
  if n == 0:
    return 1
  half = fastPow(x, n // 2)
  if n % 2 == 0:
    return half * half
  return x * half * half

ans = fastPow(input.x, input.n)
print("Result =", ans)`,
      cpp: `int fastPow(int x, int n) {
  if (n == 0) return 1;
  int half = fastPow(x, n / 2);
  if (n % 2 == 0) {
    return half * half;
  }
  return x * half * half;
}

int ans = fastPow(input.x, input.n);
cout << "Result = " << ans;`,
      java: `int fastPow(int x, int n) {
  if (n == 0) return 1;
  int half = fastPow(x, n / 2);
  if (n % 2 == 0) {
    return half * half;
  }
  return x * half * half;
}

int ans = fastPow(input.x, input.n);
System.out.println("Result = " + ans);`,
    },
  },
  {
    id: 'array-sum',
    label: 'Recursive Array Sum',
    description: 'Linear recursion over custom array input + live array snapshot',
    inputJson: `{
  "arr": [4, 7, 2, 9, 5]
}`,
    code: {
      js: `function sumRange(arr: number[], i: number): number {
  watch("i", i);
  if (i >= arr.length) return 0;
  const rest = sumRange(arr, i + 1);
  const total = arr[i] + rest;
  log("index", i, "=> partial sum", total);
  return total;
}

arrayView(input.arr, "Input Array");
const total = sumRange(input.arr, 0);
log("Final Sum =", total);`,
      py: `def sumRange(arr, i):
  watch("i", i)
  if i >= len(arr):
    return 0
  rest = sumRange(arr, i + 1)
  total = arr[i] + rest
  print("index", i, "=> partial sum", total)
  return total

arrayView(input.arr, "Input Array")
total = sumRange(input.arr, 0)
print("Final Sum =", total)`,
      cpp: `int sumRange(vector<int>& arr, int i) {
  watch("i", i);
  if (i >= arr.size()) return 0;
  int rest = sumRange(arr, i + 1);
  int total = arr[i] + rest;
  cout << "index " << i << " => partial sum " << total;
  return total;
}

arrayView(input.arr, "Input Array");
int total = sumRange(input.arr, 0);
cout << "Final Sum = " << total;`,
      java: `int sumRange(int[] arr, int i) {
  watch("i", i);
  if (i >= arr.length) return 0;
  int rest = sumRange(arr, i + 1);
  int total = arr[i] + rest;
  System.out.println("index " + i + " => partial sum " + total);
  return total;
}

arrayView(input.arr, "Input Array");
int total = sumRange(input.arr, 0);
System.out.println("Final Sum = " + total);`,
    },
  },
  {
    id: 'custom-rec',
    label: 'Custom Recurrence T(n)',
    description: 'Experiment with your own branching recurrence relation',
    inputJson: `{
  "n": 4
}`,
    code: {
      js: `function solve(n: number): number {
  if (n <= 1) return 1;
  const a = solve(n - 1);
  const b = solve(Math.floor(n / 2));
  return a + b;
}

const out = solve(input.n);
log("solve(" + input.n + ") =", out);`,
      py: `def solve(n: int) -> int:
  if n <= 1:
    return 1
  a = solve(n - 1)
  b = solve(n // 2)
  return a + b

out = solve(input.n)
print("solve(n) =", out)`,
      cpp: `int solve(int n) {
  if (n <= 1) return 1;
  int a = solve(n - 1);
  int b = solve(n / 2);
  return a + b;
}

int out = solve(input.n);
cout << "solve(n) = " << out;`,
      java: `int solve(int n) {
  if (n <= 1) return 1;
  int a = solve(n - 1);
  int b = solve(n / 2);
  return a + b;
}

int out = solve(input.n);
System.out.println("solve(n) = " + out);`,
    },
  },
  {
    id: 'two-sum',
    label: 'Iterative Two-Sum',
    description: 'Step through loops, hash map lookups, and console logs',
    inputJson: `{
  "nums": [2, 7, 11, 15],
  "target": 9
}`,
    code: {
      js: `function twoSum(nums: number[], target: number) {
  const seen: Record<number, number> = {};
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    watch("need", need);
    if (need in seen) {
      return [seen[need], i];
    }
    seen[nums[i]] = i;
  }
  return [];
}

arrayView(input.nums, "nums");
const pair = twoSum(input.nums, input.target);
log("Pair indices =", JSON.stringify(pair));`,
      py: `def twoSum(nums, target):
  seen = {}
  for i in range(len(nums)):
    need = target - nums[i]
    watch("need", need)
    if need in seen:
      return [seen[need], i]
    seen[nums[i]] = i
  return []

arrayView(input.nums, "nums")
pair = twoSum(input.nums, input.target)
print("Pair indices =", pair)`,
      cpp: `vector<int> twoSum(vector<int>& nums, int target) {
  unordered_map<int, int> seen;
  for (int i = 0; i < nums.size(); i++) {
    int need = target - nums[i];
    watch("need", need);
    if (seen.count(need)) {
      return {seen[need], i};
    }
    seen[nums[i]] = i;
  }
  return {};
}

arrayView(input.nums, "nums");
auto pair = twoSum(input.nums, input.target);
cout << "Pair indices = " << pair[0] << "," << pair[1];`,
      java: `int[] twoSum(int[] nums, int target) {
  Map<Integer, Integer> seen = new HashMap<>();
  for (int i = 0; i < nums.length; i++) {
    int need = target - nums[i];
    watch("need", need);
    if (seen.containsKey(need)) {
      return new int[]{seen.get(need), i};
    }
    seen.put(nums[i], i);
  }
  return new int[]{};
}

arrayView(input.nums, "nums");
int[] pair = twoSum(input.nums, input.target);
System.out.println("Pair indices = " + pair[0] + "," + pair[1]);`,
    },
  },
];

export function transpileToTraceableJs(source: string, lang: SandboxLanguage): string {
  return getSandboxAdapter(lang).transpileToJs(source);
}
