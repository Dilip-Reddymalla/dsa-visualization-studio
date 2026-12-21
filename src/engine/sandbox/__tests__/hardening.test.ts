import { describe, expect, it } from 'vitest';
import { executeCustomTraceSync } from '../executor';
import type { SandboxLanguage } from '../types';

function runCase(lang: SandboxLanguage, code: string, input = '{}') {
  return executeCustomTraceSync(code, input, lang);
}

describe('Sandbox Hardening, Security, Loops & Cross-Language Parity', () => {
  it('blocks infinite brace-less loops, empty loops, do-while loops, and huge array allocations instantaneously', () => {
    const hangCases: Array<[string, SandboxLanguage, string]> = [
      ['JS brace-less while(true)', 'js', 'let i = 0;\nwhile (true) i++;'],
      ['JS for(;;);', 'js', 'for (;;);'],
      ['JS do-while(true)', 'js', 'let i = 0;\ndo {\n  i++;\n} while (true);'],
      ['JS Allman while(true)', 'js', 'let i = 0;\nwhile (true)\n{\n  i++;\n}'],
      ['C++ brace-less while(1)', 'cpp', 'int main() {\n  int x = 0;\n  while (1) x++;\n  return 0;\n}'],
      ['C++ do-while(true)', 'cpp', 'int main() {\n  int x = 0;\n  do {\n    x++;\n  } while (true);\n  return 0;\n}'],
      ['Java Allman while(true)', 'java', 'public class Main {\n  public static void main(String[] a) {\n    int x = 0;\n    while (true)\n    {\n      x++;\n    }\n  }\n}'],
    ];

    for (const [label, lang, code] of hangCases) {
      const t0 = Date.now();
      const res = runCase(lang, code);
      expect(Date.now() - t0, label).toBeLessThan(3000);
      expect(res.ok, label).toBe(false);
      expect(res.error, label).toMatch(/exceeded \d+ trace steps/i);
    }

    const memBomb = runCase('js', 'const a = new Array(2 ** 28);\nlog(a.length);');
    expect(memBomb.ok).toBe(false);
    expect(memBomb.error).toMatch(/Memory limit exceeded/i);
  });

  it('blocks sandbox escape & network APIs while allowing legitimate class constructors', () => {
    const blockedCases = [
      'log(fetch("https://example.com"));',
      'const g = Function("return globalThis")();',
      'const c = (function(){}).constructor("return 1")();',
      'log(eval("1+1"));',
      'log(typeof globalThis);',
      'log(typeof process);',
    ];
    for (const code of blockedCases) {
      const res = runCase('js', code);
      expect(res.ok, code).toBe(false);
      expect(res.error, code).toMatch(/Security restriction/i);
    }
  });

  it('handles JS/TS edge cases: regex quotes, multi-line templates, TS interfaces/generics, one-liners, destructured params & Allman braces', () => {
    expect(
      runCase(
        'js',
        `class Stack { constructor() { this.a = []; } push(x) { this.a.push(x); } }\nconst s = new Stack(); s.push(1); s.push(2);\nlog("n=" + s.a.length);`
      ).logs.some((l) => l.text.includes('n=2'))
    ).toBe(true);

    expect(
      runCase(
        'js',
        `const re = /"/g;\nlog("a\\"b".replace(re, "") === "ab" ? "ok" : "bad");`
      ).logs.some((l) => l.text.includes('ok'))
    ).toBe(true);

    expect(
      runCase('js', 'const t = `line1\nline2`;\nlog("len=" + t.length);').logs.some((l) =>
        l.text.includes('len=11')
      )
    ).toBe(true);

    expect(
      runCase(
        'js',
        `interface P { x: number }\nfunction id<T>(v: T): T { return v; }\nlog("v=" + id<number>(5));`
      ).logs.some((l) => l.text.includes('v=5'))
    ).toBe(true);

    const oneLine = runCase('js', `function sq(x) { return x * x; }\nlog("sq=" + sq(4));`);
    expect(oneLine.ok, oneLine.error).toBe(true);
    expect(oneLine.logs.some((l) => l.text.includes('sq=16'))).toBe(true);
    expect(oneLine.steps.length).toBeGreaterThan(2);

    const destruct = runCase('js', `function f({a, b}) { return a + b; }\nlog("s=" + f({a: 1, b: 2}));`);
    expect(destruct.ok, destruct.error).toBe(true);
    expect(destruct.logs.some((l) => l.text.includes('s=3'))).toBe(true);

    expect(
      runCase('js', String.raw`const p = "C:\\";` + '\nlog("p=" + p);').logs.some((l) =>
        l.text.includes('p=C:\\')
      )
    ).toBe(true);

    expect(
      runCase('js', `function add(a, b)\n{\n  return a + b;\n}\nlog("add=" + add(2, 3));`).logs.some((l) =>
        l.text.includes('add=5')
      )
    ).toBe(true);
  });

  it('handles Python semantics cleanly across classes, comprehensions, slicing, math, sorting, negative ops & tuple swaps', () => {
    const pySolution = runCase(
      'py',
      `class Solution:\n    def twoSum(self, nums, target):\n        seen = {}\n        for i, x in enumerate(nums):\n            if target - x in seen:\n                return [seen[target - x], i]\n            seen[x] = i\n        return []`,
      '{"nums": [2, 7, 11, 15], "target": 9}'
    );
    expect(pySolution.ok, pySolution.error).toBe(true);
    expect(pySolution.logs.some((l) => l.text.includes('[0,1]'))).toBe(true);

    const pyMathOps = runCase(
      'py',
      `import math\nfrom collections import deque\na = [5, 2, 4, 1, 3]\nfor i in range(len(a)):\n    for j in range(len(a) - i - 1):\n        if a[j] > a[j + 1]:\n            a[j], a[j + 1] = a[j + 1], a[j]\nq = deque([10, 20])\nq.appendleft(5)\nprint("sorted=", a, "fdiv=", -7 // 2, "mod=", -7 % 3, "q0=", q.popleft(), "rev=", "abc"[::-1], "rep=", "-" * 3, "g=", math.gcd(12, 18))`
    );
    expect(pyMathOps.ok, pyMathOps.error).toBe(true);
    const pyLog = pyMathOps.logs.map((l) => l.text).join('\n');
    expect(pyLog).toContain('sorted= [1,2,3,4,5]');
    expect(pyLog).toContain('fdiv= -4');
    expect(pyLog).toContain('mod= 2');
    expect(pyLog).toContain('q0= 5');
    expect(pyLog).toContain('rev= cba');
    expect(pyLog).toContain('rep= ---');
    expect(pyLog).toContain('g= 6');

    const pyComp = runCase(
      'py',
      `grid = [[0] * 3 for _ in range(2)]\nnums = [1, 10, 9]\nnums.sort()\nd = {"a": 1, "b": 2}\nprint("sum=", sum([x * x for x in [1, 2, 3] if 0 <= x < 4]), "neg=", nums[-1], "get=", d.get("z", 99), "in=", 9 in nums, "notin=", 5 not in nums, "grid=", len(grid), "lit=", "rock and roll")`
    );
    expect(pyComp.ok, pyComp.error).toBe(true);
    const compLog = pyComp.logs.map((l) => l.text).join('\n');
    expect(compLog).toContain('sum= 14');
    expect(compLog).toContain('neg= 10');
    expect(compLog).toContain('get= 99');
    expect(compLog).toContain('in= true');
    expect(compLog).toContain('notin= true');
    expect(compLog).toContain('lit= rock and roll');

    const pyClass = runCase(
      'py',
      `class Node:\n    def __init__(self, v):\n        self.v = v\n    def val(self):\n        return self.v\nn = Node(42)\nprint("node=", n.val(), end="")`
    );
    expect(pyClass.ok, pyClass.error).toBe(true);
    expect(pyClass.logs.some((l) => l.text.includes('node= 42'))).toBe(true);
  });

  it('handles C++ structs, classes, STL containers, binary search int-division, char math & forward decls', () => {
    const cppRes = runCase(
      'cpp',
      `#include <iostream>
#include <vector>
#include <stack>
#include <queue>
#include <set>
#include <unordered_map>
#include <algorithm>
#define MAX_N 5
using namespace std;
typedef long long ll;

int add(int a, int b = 10);

struct Node {
    int val;
    Node* next;
    Node(int v) : val(v), next(nullptr) {}
};

int binSearch(const vector<int>& a, int target) {
    int lo = 0, hi = (int)a.size() - 1;
    while (lo <= hi) {
        int mid = (lo + hi) / 2;
        if (a[mid] == target) return mid;
        if (a[mid] < target) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}

int add(int a, int b) { return a + b; }

int main() {
    Node* head = new Node(77);
    int arr[5] = {1, 3, 5, 7, 9};
    vector<int> v = {5, 1, 9};
    sort(v.begin(), v.end());
    unordered_map<int, int> mp;
    mp[1]++;
    stack<int> st;
    st.push(99);
    set<int> s;
    s.insert(42);
    string w = "az";
    w.push_back('!');
    cout << "bs=" << binSearch({1, 3, 5, 7, 9}, 7) << " div=" << (7 + 8) / 2 << " char=" << (w[1] - 'a') << " mp=" << mp[1] << " st=" << st.top() << " head=" << head->val << " add=" << add(5) << " set=" << s.count(42) << " vback=" << v.back() << " w=" << w << endl;
    return 0;
}`
    );
    expect(cppRes.ok, cppRes.error).toBe(true);
    const out = cppRes.logs.map((l) => l.text).join('\n');
    expect(out).toContain('bs=3');
    expect(out).toContain('div=7');
    expect(out).toContain('char=25');
    expect(out).toContain('mp=1');
    expect(out).toContain('st=99');
    expect(out).toContain('head=77');
    expect(out).toContain('add=15');
    expect(out).toContain('set=1');
    expect(out).toContain('vback=9');
    expect(out).toContain('w=az!');

    const cppSlashChar = runCase(
      'cpp',
      String.raw`int main() { char c = '\\'; cout << "ok" << endl; return 0; }`
    );
    expect(cppSlashChar.ok, cppSlashChar.error).toBe(true);
  });

  it('handles Java Solution classes without main, 2D arrays, StringBuilder, getOrDefault, charAt math & fib recursion', () => {
    const javaSolution = runCase(
      'java',
      `class Solution {
    public int search(int[] nums, int target) {
        int lo = 0, hi = nums.length - 1;
        while (lo <= hi) {
            int mid = (lo + hi) / 2;
            if (nums[mid] == target) return mid;
            if (nums[mid] < target) lo = mid + 1;
            else hi = mid - 1;
        }
        return -1;
    }
}`,
      '{"nums": [2, 5, 8, 12, 16], "target": 12}'
    );
    expect(javaSolution.ok, javaSolution.error).toBe(true);
    expect(javaSolution.logs.some((l) => l.text.includes('3'))).toBe(true);

    const javaIdioms = runCase(
      'java',
      `import java.util.*;
public class Main {
    static int fib(int n) {
        if (n <= 1) return n;
        return fib(n - 1) + fib(n - 2);
    }
    public static void main(String[] args) {
        int[][] dp = new int[2][3];
        long mod = 1000000007L;
        StringBuilder sb = new StringBuilder("hi");
        sb.append("!");
        Map<String, Integer> map = new HashMap<>();
        int v = map.getOrDefault("k", 7);
        String s = "az";
        List<Integer> list = new ArrayList<>();
        list.add(10);
        list.add(20);
        list.remove(0);
        System.out.println("div=" + (7 / 2) + " ch=" + (s.charAt(1) - 'a') + " v=" + v + " sb=" + sb.toString() + " l0=" + list.get(0) + " fib=" + fib(8) + " mod=" + mod + " rows=" + dp.length);
    }
}`
    );
    expect(javaIdioms.ok, javaIdioms.error).toBe(true);
    const jOut = javaIdioms.logs.map((l) => l.text).join('\n');
    expect(jOut).toContain('div=3');
    expect(jOut).toContain('ch=25');
    expect(jOut).toContain('v=7');
    expect(jOut).toContain('sb=hi!');
    expect(jOut).toContain('l0=20');
    expect(jOut).toContain('fib=21');
    expect(jOut).toContain('mod=1000000007');
    expect(jOut).toContain('rows=2');
  });

  it('runs exact LeetCode C++ palindrome partition snippet (including helper-first order) with {"s":"aab"}', () => {
    const res1 = runCase(
      'cpp',
      `class Solution {
public:
    vector<vector<string>> partition(string s) {
        vector<vector<string>> ans;
        vector<string> temp;
        palinPart(s,ans,temp,0);
        return ans;
    }
    void palinPart(string& s, vector<vector<string>>& ans, vector<string>& temp, int index){
        if(index==s.length()){
            ans.push_back(temp);
            return;
        }
        for(int i=index;i<s.length();++i){
            if(isPalindrome(s,index,i)){
                temp.push_back(s.substr(index,i-index+1));
                palinPart(s,ans,temp,i+1);
                temp.pop_back();
            }
        }
        return;
    }
    bool isPalindrome(string s, int start,int end){
        while(start<=end){
            if(s[start]!=s[end]) return false;
            start++;
            end--;
        }
        return true;
    }
};`,
      '{"s":"aab"}'
    );
    expect(res1.ok, res1.error).toBe(true);
    expect(res1.logs.map((l) => l.text).join('\n')).toContain('[["a","a","b"],["aa","b"]]');

    // Helpers placed BEFORE partition -> call-graph root still selects partition("aab")!
    const res2 = runCase(
      'cpp',
      `class Solution {
public:
    bool isPalindrome(string s, int start, int end) {
        while (start <= end) {
            if (s[start] != s[end]) return false;
            start++;
            end--;
        }
        return true;
    }
    void palinPart(string& s, vector<vector<string>>& ans, vector<string>& temp, int index) {
        if (index == s.length()) {
            ans.push_back(temp);
            return;
        }
        for (int i = index; i < s.length(); ++i) {
            if (isPalindrome(s, index, i)) {
                temp.push_back(s.substr(index, i - index + 1));
                palinPart(s, ans, temp, i + 1);
                temp.pop_back();
            }
        }
    }
    vector<vector<string>> partition(string s) {
        vector<vector<string>> ans;
        vector<string> temp;
        palinPart(s, ans, temp, 0);
        return ans;
    }
};`,
      '{"s":"aab"}'
    );
    expect(res2.ok, res2.error).toBe(true);
    expect(res2.logs.map((l) => l.text).join('\n')).toContain('[["a","a","b"],["aa","b"]]');
  });

  it('supports C++ using/typedef, template<>, copy-on-assign, STL algorithms & Java arbitrary main-class, format, computeIfAbsent, merge', () => {
    const cppRes = runCase(
      'cpp',
      `using ll = long long;
typedef vector<int> vi;
template<typename T>
T pickMax(T a, T b) { return a > b ? a : b; }

int main() {
    vi a = {1, 2, 2, 4, 7};
    vi b = a;
    b[0] = 99;
    b.emplace_back(5);
    ll sumA = accumulate(a.begin(), a.end(), 0);
    int c2 = count(a.begin(), a.end(), 2);
    int lb = lower_bound(a.begin(), a.end(), 4) - a.begin();
    int mx = pickMax(*max_element(a.begin(), a.end()), 3);
    cout << "a0=" << a[0] << " b0=" << b[0] << " sum=" << sumA << " c2=" << c2 << " lb=" << lb << " mx=" << mx << endl;
    return 0;
}`
    );
    expect(cppRes.ok, cppRes.error).toBe(true);
    expect(cppRes.logs.map((l) => l.text).join('\n')).toContain(
      'a0=1 b0=99 sum=16 c2=2 lb=3 mx=7'
    );

    const javaRes = runCase(
      'java',
      `import java.util.*;
public class App {
    public static void main(String[] args) {
        Map<String, List<Integer>> adj = new TreeMap<>();
        adj.computeIfAbsent("a", k -> new ArrayList<>()).add(5);
        adj.computeIfAbsent("a", k -> new ArrayList<>()).add(9);
        Map<String, Integer> counts = new HashMap<>();
        counts.merge("x", 2, Integer::sum);
        counts.merge("x", 3, Integer::sum);
        String msg = String.format("n=%d min=%d count=%d", adj.get("a").size(), Collections.min(adj.get("a")), counts.get("x"));
        System.out.println(msg);
    }
}`
    );
    expect(javaRes.ok, javaRes.error).toBe(true);
    expect(javaRes.logs.map((l) => l.text).join('\n')).toContain('n=2 min=5 count=5');
  });

  it('reports clear line-numbered unsupported construct diagnostics and flushes partial stdout on error', () => {
    const cinRes = runCase('cpp', 'int main() {\n  int x;\n  cin >> x;\n  return 0;\n}');
    expect(cinRes.ok).toBe(false);
    expect(cinRes.errorLine).toBe(3);
    expect(cinRes.error).toMatch(/line 3.*cin/i);

    const scannerRes = runCase(
      'java',
      'public class App {\n  public static void main(String[] a) {\n    Scanner sc = new Scanner(System.in);\n  }\n}'
    );
    expect(scannerRes.ok).toBe(false);
    expect(scannerRes.errorLine).toBe(3);
    expect(scannerRes.error).toMatch(/line 3.*Scanner/i);

    const macroRes = runCase('cpp', '#define SQ(x) ((x)*(x))\nint main() { return 0; }');
    expect(macroRes.ok).toBe(false);
    expect(macroRes.errorLine).toBe(1);
    expect(macroRes.error).toMatch(/line 1.*macro/i);

    const partialPy = runCase(
      'py',
      'print("flushed_before_err", end="")\nx = 1\nwhile True:\n    x += 1'
    );
    expect(partialPy.ok).toBe(false);
    expect(partialPy.logs.some((l) => l.text.includes('flushed_before_err'))).toBe(true);
  });
});
