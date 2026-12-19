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
});
