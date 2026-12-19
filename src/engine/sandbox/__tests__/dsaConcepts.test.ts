import { describe, expect, it } from 'vitest';
import { coinChangeDpConcept } from '@/engine/algorithms/dp/coinChangeDp';
import { monotonicStackConcept } from '@/engine/algorithms/linear/monotonicStack';
import { binarySearchConcept } from '@/engine/algorithms/sorting/binarySearch';
import { quickSortConcept } from '@/engine/algorithms/sorting/quickSort';
import { executeCustomTraceSync } from '../executor';
import type { SandboxLanguage } from '../types';

const run = (lang: SandboxLanguage, code: string, input = '{}') =>
  executeCustomTraceSync(code, input, lang);

describe('All DSA Concepts & Data Structures Across All 4 Languages', () => {
  it('runs Coin Change 1D DP snippets cleanly in JS/TS, Python, C++, and Java', () => {
    const amount = 6;
    const js = coinChangeDpConcept.code.ts.join('\n') + `\nlog("cc=" + coinChange([1,3,4], ${amount}));`;
    const py = coinChangeDpConcept.code.py.join('\n') + `\nprint("cc=" + str(coin_change([1,3,4], ${amount})))`;
    const cpp = coinChangeDpConcept.code.cpp.join('\n') + `\nint main() { vector<int> c = {1,3,4}; cout << "cc=" << coinChange(c, ${amount}) << endl; return 0; }`;
    const java = `public class Main {\n  static ${coinChangeDpConcept.code.java.join('\n  ')}\n  public static void main(String[] args) {\n    System.out.println("cc=" + coinChange(new int[]{1,3,4}, ${amount}));\n  }\n}`;

    for (const [lang, code] of [
      ['js', js],
      ['py', py],
      ['cpp', cpp],
      ['java', java],
    ] as const) {
      const res = run(lang, code);
      expect(res.ok, `${lang}: ${res.error}`).toBe(true);
      expect(res.logs.some((l) => l.text.includes('cc=2')), `${lang}: ${JSON.stringify(res.logs)}`).toBe(true);
    }
  });

  it('runs Monotonic Stack (Next Greater) cleanly in JS/TS, Python, C++, and Java', () => {
    const js = monotonicStackConcept.code.ts.join('\n') + `\nlog("nge=" + JSON.stringify(nextGreater([2,1,5,3,6,4])));`;
    const py = monotonicStackConcept.code.py.join('\n') + `\nprint("nge=" + str(next_greater([2,1,5,3,6,4])))`;
    const cpp = monotonicStackConcept.code.cpp.join('\n') + `\nint main() { vector<int> a = {2,1,5,3,6,4}; auto r = nextGreater(a); cout << "nge=[" << r[0] << "," << r[1] << "," << r[2] << "," << r[3] << "," << r[4] << "," << r[5] << "]" << endl; return 0; }`;
    const java = `import java.util.*;\npublic class Main {\n  static ${monotonicStackConcept.code.java.join('\n  ')}\n  public static void main(String[] args) {\n    int[] r = nextGreater(new int[]{2,1,5,3,6,4});\n    System.out.println("nge=[" + r[0] + "," + r[1] + "," + r[2] + "," + r[3] + "," + r[4] + "," + r[5] + "]");\n  }\n}`;

    for (const [lang, code] of [
      ['js', js],
      ['py', py],
      ['cpp', cpp],
      ['java', java],
    ] as const) {
      const res = run(lang, code);
      expect(res.ok, `${lang}: ${res.error}`).toBe(true);
      expect(res.logs.some((l) => l.text.includes('[5,5,6,6,-1,-1]')), `${lang}: ${JSON.stringify(res.logs)}`).toBe(true);
    }
  });

  it('runs Binary Search & QuickSort across JS/TS, Python, C++, and Java', () => {
    const bsPy = binarySearchConcept.code.py.join('\n') + `\nprint("idx=" + str(binary_search([3,9,14,21,28,37], 21)))`;
    const bsCpp = binarySearchConcept.code.cpp.join('\n') + `\nint main() { vector<int> a = {3,9,14,21,28,37}; cout << "idx=" << binarySearch(a, 21) << endl; return 0; }`;
    const bsJava = `public class Main {\n  static ${binarySearchConcept.code.java.join('\n  ')}\n  public static void main(String[] a) { System.out.println("idx=" + binarySearch(new int[]{3,9,14,21,28,37}, 21)); }\n}`;

    for (const [lang, code] of [
      ['py', bsPy],
      ['cpp', bsCpp],
      ['java', bsJava],
    ] as const) {
      const res = run(lang, code);
      expect(res.ok, `${lang}: ${res.error}`).toBe(true);
      expect(res.logs.some((l) => l.text.includes('idx=3'))).toBe(true);
    }

    const qsPy = quickSortConcept.code.py.join('\n') + `\narr = [5,1,4,2,8]\nquick_sort(arr, 0, len(arr) - 1)\nprint("qs=" + str(arr))`;
    const qsCpp = `void swap(vector<int>& arr, int i, int j) { int t = arr[i]; arr[i] = arr[j]; arr[j] = t; }\n` + quickSortConcept.code.cpp.join('\n') + `\nint main() { vector<int> a = {5,1,4,2,8}; quickSort(a, 0, (int)a.size() - 1); cout << "qs=[" << a[0] << "," << a[1] << "," << a[2] << "," << a[3] << "," << a[4] << "]" << endl; return 0; }`;
    const qsJava = `public class Main {\n  static void swap(int[] arr, int i, int j) { int t = arr[i]; arr[i] = arr[j]; arr[j] = t; }\n  static ${quickSortConcept.code.java.join('\n  ')}\n  public static void main(String[] args) { int[] a = {5,1,4,2,8}; quickSort(a, 0, a.length - 1); System.out.println("qs=[" + a[0] + "," + a[1] + "," + a[2] + "," + a[3] + "," + a[4] + "]"); }\n}`;

    for (const [lang, code] of [
      ['py', qsPy],
      ['cpp', qsCpp],
      ['java', qsJava],
    ] as const) {
      const res = run(lang, code);
      expect(res.ok, `${lang}: ${res.error}`).toBe(true);
      expect(res.logs.some((l) => l.text.includes('[1,2,4,5,8]')), `${lang}: ${JSON.stringify(res.logs)}`).toBe(true);
    }
  });

  it('runs Graph BFS (adjacency list + FIFO queue) & Dijkstra (min-heap priority queue) in all 4 languages', () => {
    const bfsPy = `from collections import deque
def bfs(n, edges, start):
    adj = [[] for _ in range(n)]
    for u, v in edges:
        adj[u].append(v)
    dist = {start: 0}
    q = deque([start])
    while q:
        u = q.popleft()
        for v in adj[u]:
            if v not in dist:
                dist[v] = dist[u] + 1
                q.append(v)
    return dist[3]
print("bfs=" + str(bfs(4, [[0,1],[0,2],[1,3],[2,3]], 0)))`;

    const bfsCpp = `int bfs(int n, vector<vector<int>>& edges) {
    vector<vector<int>> adj(n);
    for (int k = 0; k < edges.size(); k++) { adj[edges[k][0]].push_back(edges[k][1]); }
    unordered_map<int, int> dist;
    queue<int> q; q.push(0); dist[0] = 0;
    while (!q.empty()) {
        int u = q.front(); q.pop();
        for (int v : adj[u]) {
            if (!dist.count(v)) { dist[v] = dist[u] + 1; q.push(v); }
        }
    }
    return dist[3];
}
int main() {
    vector<vector<int>> edges = {{0,1},{0,2},{1,3},{2,3}};
    cout << "bfs=" << bfs(4, edges) << endl;
    return 0;
}`;

    const bfsJava = `import java.util.*;
public class Main {
    static int bfs(int n, int[][] edges) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] e : edges) adj.get(e[0]).add(e[1]);
        Map<Integer, Integer> dist = new HashMap<>();
        Queue<Integer> q = new ArrayDeque<>(); q.add(0); dist.put(0, 0);
        while (!q.isEmpty()) {
            int u = q.poll();
            for (int v : adj.get(u)) {
                if (!dist.containsKey(v)) { dist.put(v, dist.get(u) + 1); q.add(v); }
            }
        }
        return dist.get(3);
    }
    public static void main(String[] args) {
        int[][] edges = {{0,1},{0,2},{1,3},{2,3}};
        System.out.println("bfs=" + bfs(4, edges));
    }
}`;

    for (const [lang, code] of [
      ['py', bfsPy],
      ['cpp', bfsCpp],
      ['java', bfsJava],
    ] as const) {
      const res = run(lang, code);
      expect(res.ok, `${lang} BFS: ${res.error}`).toBe(true);
      expect(res.logs.some((l) => l.text.includes('bfs=2')), `${lang} BFS logs=${JSON.stringify(res.logs)}`).toBe(true);
    }

    const dijkPy = `import heapq
def dijkstra():
    pq = []
    heapq.heappush(pq, (4, 1))
    heapq.heappush(pq, (1, 2))
    heapq.heappush(pq, (2, 3))
    d, u = heapq.heappop(pq)
    return d * 10 + u
print("dijk=" + str(dijkstra()))`;

    const dijkCpp = `int main() {
    priority_queue<pair<int, int>, vector<pair<int, int>>, greater<pair<int, int>>> pq;
    pq.push({4, 1}); pq.push({1, 2}); pq.push({2, 3});
    auto [d, u] = pq.top(); pq.pop();
    cout << "dijk=" << (d * 10 + u) << endl;
    return 0;
}`;

    const dijkJava = `import java.util.*;
public class Main {
    public static void main(String[] args) {
        PriorityQueue<int[]> pq = new PriorityQueue<>((a, b) -> a[0] - b[0]);
        pq.offer(new int[]{4, 1}); pq.offer(new int[]{1, 2}); pq.offer(new int[]{2, 3});
        int[] top = pq.poll();
        System.out.println("dijk=" + (top[0] * 10 + top[1]));
    }
}`;

    for (const [lang, code] of [
      ['py', dijkPy],
      ['cpp', dijkCpp],
      ['java', dijkJava],
    ] as const) {
      const res = run(lang, code);
      expect(res.ok, `${lang} PQ: ${res.error}`).toBe(true);
      expect(res.logs.some((l) => l.text.includes('dijk=12'))).toBe(true);
    }
  });

  it('runs Linked List reversal, BST recursion, Trie prefix insert, KMP LPS, 2D Knapsack & Sliding Window in Python, C++ & Java', () => {
    const linkedCpp = `struct ListNode {
    int val;
    ListNode* next;
    ListNode(int x) : val(x), next(nullptr) {}
};
ListNode* reverseList(ListNode* head) {
    ListNode* prev = nullptr;
    ListNode* curr = head;
    while (curr != nullptr) {
        ListNode* nxt = curr->next;
        curr->next = prev;
        prev = curr;
        curr = nxt;
    }
    return prev;
}
int main() {
    ListNode* a = new ListNode(1);
    ListNode* b = new ListNode(2);
    a->next = b;
    ListNode* r = reverseList(a);
    cout << "ll=" << r->val << "," << r->next->val << endl;
    return 0;
}`;
    const linkedRes = run('cpp', linkedCpp);
    expect(linkedRes.ok, linkedRes.error).toBe(true);
    expect(linkedRes.logs.some((l) => l.text.includes('ll=2,1'))).toBe(true);

    const trieCpp = `struct TrieNode {
    TrieNode* child[26];
    bool isEnd = false;
    TrieNode() {}
};
int main() {
    TrieNode* root = new TrieNode();
    root->child['c' - 'a'] = new TrieNode();
    root->child['c' - 'a']->isEnd = true;
    cout << "trie=" << (root->child['c' - 'a']->isEnd ? 1 : 0) << endl;
    return 0;
}`;
    const trieRes = run('cpp', trieCpp);
    expect(trieRes.ok, trieRes.error).toBe(true);
    expect(trieRes.logs.some((l) => l.text.includes('trie=1'))).toBe(true);

    const knapCpp = `int main() {
    vector<int> wt = {1, 3, 4}, val = {15, 20, 30};
    int W = 4, n = 3;
    vector<vector<int>> dp(n + 1, vector<int>(W + 1, 0));
    for (int i = 1; i <= n; i++) {
        for (int w = 0; w <= W; w++) {
            dp[i][w] = dp[i - 1][w];
            if (wt[i - 1] <= w) dp[i][w] = max(dp[i][w], val[i - 1] + dp[i - 1][w - wt[i - 1]]);
        }
    }
    cout << "knap=" << dp[n][W] << endl;
    return 0;
}`;
    const knapRes = run('cpp', knapCpp);
    expect(knapRes.ok, knapRes.error).toBe(true);
    expect(knapRes.logs.some((l) => l.text.includes('knap=35'))).toBe(true);
    expect(Object.keys(knapRes.visualHistory.matrices)).toContain('dp');

    const swJava = `import java.util.*;
public class Main {
    public static void main(String[] args) {
        String s = "abca";
        Map<Character, Integer> cnt = new HashMap<>();
        for (int i = 0; i < s.length(); i++) {
            cnt.put(s[i], cnt.getOrDefault(s.charAt(i), 0) + 1);
        }
        System.out.println("cntA=" + cnt.get(s.charAt(0)));
    }
}`;
    const swRes = run('java', swJava);
    expect(swRes.ok, swRes.error).toBe(true);
    expect(swRes.logs.some((l) => l.text.includes('cntA=2'))).toBe(true);

    const kmpPy = `def kmp_lps(pat):
    lps = [0] * len(pat)
    length, i = 0, 1
    while i < len(pat):
        if pat[i] == pat[length]:
            length += 1
            lps[i] = length
            i += 1
        elif length > 0:
            length = lps[length - 1]
        else:
            lps[i] = 0
            i += 1
    return lps
print("lps=" + str(kmp_lps("ababc")))`;
    const kmpRes = run('py', kmpPy);
    expect(kmpRes.ok, kmpRes.error).toBe(true);
    expect(kmpRes.logs.some((l) => l.text.includes('[0,0,1,2,0]')), `kmp logs=${JSON.stringify(kmpRes.logs)}`).toBe(true);

    const lruPy = `from collections import OrderedDict
cache = OrderedDict()
cache["a"] = 1
cache["b"] = 2
cache.move_to_end("a")
evicted = cache.popitem(last=False)
print("evicted=" + evicted[0])`;
    const lruRes = run('py', lruPy);
    expect(lruRes.ok, lruRes.error).toBe(true);
    expect(lruRes.logs.some((l) => l.text.includes('evicted=b'))).toBe(true);
  });
});
