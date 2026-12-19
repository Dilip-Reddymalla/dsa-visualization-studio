import { describe, expect, it } from 'vitest';
import { SANDBOX_ADAPTERS } from '../adapters';
import { executeCustomTraceSync } from '../executor';
import {
  countBracesOutsideStrings,
  splitTopLevelCommaList,
  stripLineComment,
} from '../utils/lexerUtils';

describe('Modular Sandbox Lexer & Language Adapters', () => {
  it('handles comments, strings, braces, and nested template commas safely', () => {
    expect(stripLineComment('return false; // comment', '//')).toBe('return false;');
    expect(stripLineComment('const s = "a//b"; // trailing', '//')).toBe('const s = "a//b";');
    expect(stripLineComment('x = 1 # py comment', '#')).toBe('x = 1');

    expect(countBracesOutsideStrings('if (s == "{}") {')).toBe(1);

    const params = splitTopLevelCommaList(
      'const vector<int>& arr, unordered_map<int, int>& seen, int target'
    );
    expect(params).toEqual([
      'const vector<int>& arr',
      'unordered_map<int, int>& seen',
      'int target',
    ]);
  });

  it('executes every registered adapter exampleCode cleanly', () => {
    for (const adapter of SANDBOX_ADAPTERS) {
      const res = executeCustomTraceSync(
        adapter.exampleCode,
        '{"arr": [4, 9, 2, 15, 7]}',
        adapter.id
      );
      expect(res.ok, `${adapter.id}: ${res.error}`).toBe(true);
      expect(res.logs.some((l) => l.text.includes('Max = 15'))).toBe(true);
      expect(res.arraySnapshots.length).toBeGreaterThan(0);
    }
  });

  it('handles C++ range-based for loops, vector constructors, and INT_MAX/INT_MIN', () => {
    const res = executeCustomTraceSync(
      `#include <iostream>
#include <vector>
#include <climits>
using namespace std;

int findMin(const vector<int>& nums) {
  int best = INT_MAX; // start high
  for (int x : nums) {
    if (x < best) best = x;
  }
  return best;
}

int main() {
  vector<int> a = {12, 3, 19, 7};
  cout << "Min=" << findMin(a) << endl;
  return 0;
}`,
      '{}',
      'cpp'
    );
    expect(res.ok, res.error).toBe(true);
    expect(res.logs.some((l) => l.text.includes('Min=3'))).toBe(true);
    expect(Object.keys(res.stepPointers).length).toBeGreaterThan(0);
  });

  it('handles Java enhanced-for loops, ArrayList, and Integer.MIN_VALUE', () => {
    const res = executeCustomTraceSync(
      `import java.util.*;
public class Main {
  static int findMax(int[] nums) {
    int best = Integer.MIN_VALUE;
    for (int v : nums) {
      if (v > best) best = v;
    }
    return best;
  }
  public static void main(String[] args) {
    int[] arr = {5, 21, 9, 14};
    System.out.println("Max=" + findMax(arr));
  }
}`,
      '{}',
      'java'
    );
    expect(res.ok, res.error).toBe(true);
    expect(res.logs.some((l) => l.text.includes('Max=21'))).toBe(true);
    expect(Object.keys(res.stepPointers).length).toBeGreaterThan(0);
  });

  it('handles JS for..of loops and TypeScript annotations with inline comments', () => {
    const res = executeCustomTraceSync(
      `function sum(arr: number[]): number {
  let total: number = 0; // accumulator
  for (const val of arr) {
    total += val;
  }
  return total; // done
}
log("Sum =", sum([2, 4, 6]));`,
      '{}',
      'js'
    );
    expect(res.ok, res.error).toBe(true);
    expect(res.logs.some((l) => l.text.includes('Sum = 12'))).toBe(true);
    expect(Object.keys(res.stepPointers).length).toBeGreaterThan(0);
  });

  it('tracks multiple arrays, 2D matrices, multiple strings, and maps independently in visualHistory', () => {
    const res = executeCustomTraceSync(
      `function analyze(a, b, s1, s2) {
  const seen = { start: 1 };
  const dp = [[1, 2], [3, 4]];
  for (let i = 0; i < a.length; i++) {
    seen[a[i]] = b[i];
  }
  return dp[1][1];
}
log("done", analyze([10, 20], [5, 15], "abc", "xyz"));`,
      '{}',
      'js'
    );
    expect(res.ok, res.error).toBe(true);
    expect(Object.keys(res.visualHistory.arrays)).toEqual(expect.arrayContaining(['a', 'b']));
    expect(Object.keys(res.visualHistory.strings)).toEqual(expect.arrayContaining(['s1', 's2']));
    expect(Object.keys(res.visualHistory.matrices)).toContain('dp');
    expect(Object.keys(res.visualHistory.maps)).toContain('seen');
    const seenTrack = res.visualHistory.maps.seen;
    expect(seenTrack[seenTrack.length - 1].entries).toEqual(
      expect.arrayContaining([
        ['10', '5'],
        ['20', '15'],
      ])
    );
  });

  it('handles Python f-strings (nested braces, format specs, backticks), enumerate, 3-arg range, tuple swap & docstrings', () => {
    const res = executeCustomTraceSync(
      `"""
Multi-line docstring ignored cleanly
"""
def demo(arr):
  a, b = 1, 2
  a, b = b, a
  rev = []
  for idx in range(len(arr) - 1, -1, -1):
    rev.append(arr[idx])
  for i, val in enumerate(rev):
    print(f"idx={i} val={val:.2f} price=\${val} dict={{ok}} backtick=\`ok\` literal=\${{safe}}")
  return a, b

res = demo([10, 20, 30])
print(f"Tuple={{'x':1}} -> {res[0]},{res[1]}")`,
      '{}',
      'py'
    );
    expect(res.ok, res.error).toBe(true);
    expect(res.logs.some((l) => l.text.includes('idx=0 val=30 price=$30'))).toBe(true);
    expect(res.logs.some((l) => l.text.includes('literal=${safe}'))).toBe(true);
    expect(res.logs.some((l) => l.text.includes('-> 2,1'))).toBe(true);
  });

  it('handles C++ block comments and multi-line JS array expressions', () => {
    const cppRes = executeCustomTraceSync(
      `/* multi-line
         block comment */
int main() {
  int x = 5; /* inline block */
  cout << "x=" << x << endl;
  return 0;
}`,
      '{}',
      'cpp'
    );
    expect(cppRes.ok, cppRes.error).toBe(true);
    expect(cppRes.logs.some((l) => l.text.includes('x=5'))).toBe(true);

    const jsRes = executeCustomTraceSync(
      `const arr = [
  1,
  2,
  3
];
log("len=", arr.length);`,
      '{}',
      'js'
    );
    expect(jsRes.ok, jsRes.error).toBe(true);
    expect(jsRes.logs.some((l) => l.text.includes('len= 3'))).toBe(true);
  });

  it('reports clear line-numbered syntax errors for invalid user code', () => {
    const pyMissingColon = executeCustomTraceSync(
      `def bad(x)\n  return x`,
      '{}',
      'py'
    );
    expect(pyMissingColon.ok).toBe(false);
    expect(pyMissingColon.error).toContain('line 1');
    expect(pyMissingColon.error).toContain("':'");

    const cppUnclosedBrace = executeCustomTraceSync(
      `int main() {\n  int x = 1;\n`,
      '{}',
      'cpp'
    );
    expect(cppUnclosedBrace.ok).toBe(false);
    expect(cppUnclosedBrace.error).toContain('line 1');
    expect(cppUnclosedBrace.error).toContain("unclosed '{'");

    const jsUnterminatedStr = executeCustomTraceSync(
      `const x = "hello;\nlog(x);`,
      '{}',
      'js'
    );
    expect(jsUnterminatedStr.ok).toBe(false);
    expect(jsUnterminatedStr.error).toContain('line 1');
    expect(jsUnterminatedStr.error?.toLowerCase()).toContain('unterminated string');
  });

  it('executes Python is_palindrome with f-string ternary expression and tracks left/right pointers', () => {
    const res = executeCustomTraceSync(
      `def is_palindrome(s: str) -> bool:
    left = 0
    right = len(s) - 1

    while left < right:
        if s[left] != s[right]:
            return False  # Mismatch found
        left += 1
        right -= 1

    return True

if __name__ == "__main__":
    word = "racecar"
    print(f"{word} is palindrome: {'Yes' if is_palindrome(word) else 'No'}")`,
      '{}',
      'py'
    );
    expect(res.ok, res.error).toBe(true);
    expect(res.stringSnapshots.length).toBeGreaterThan(0);
    expect(res.logs.some((l) => l.text.includes('racecar is palindrome: Yes'))).toBe(true);
  });

  it('executes full C++ palindrome partitioning with multi-line signatures, nested vector<vector<string> >, and pass-by-value semantics', () => {
    const res = executeCustomTraceSync(
      `#include <iostream>
#include <vector>
#include <string>
using namespace std;

bool isPalindrome(string s, int start, int end) {
    while (start < end) {
        if (s[start] != s[end]) {
            return false;
        }
        start++;
        end--;
    }
    return true;
}

void palinPart(string s, vector<vector<string> >& ans,
               vector<string> temp, int index) {

    if (index == s.length()) {
        ans.push_back(temp);
        return;
    }

    for (int i = index; i < s.length(); i++) {

        if (isPalindrome(s, index, i)) {

            temp.push_back(s.substr(index, i - index + 1));

            palinPart(s, ans, temp, i + 1);

            temp.pop_back();
        }
    }
}

vector<vector<string> > partition(string s) {
    vector<vector<string> > ans;
    vector<string> temp;

    palinPart(s, ans, temp, 0);

    return ans;
}

int main() {
    vector<vector<string> > result = partition("aabb");

    for (int i = 0; i < result.size(); i++) {
        cout << "[ ";

        for (int j = 0; j < result[i].size(); j++) {
            cout << result[i][j] << " ";
        }

        cout << "]" << endl;
    }

    return 0;
}`,
      '{}',
      'cpp'
    );
    expect(res.ok, res.error).toBe(true);
    const joinedLogs = res.logs.map((l) => l.text).join(' ');
    expect(joinedLogs).toContain('aa ');
    expect(joinedLogs).toContain('bb ');
    expect(res.stringSnapshots.some((s) => s.text === 'aabb')).toBe(true);
    expect(res.steps.length).toBeGreaterThan(20);
  });

  it('unwraps C++ LeetCode class Solution { public: ... }; and auto-invokes the entry method when main() is omitted', () => {
    const res = executeCustomTraceSync(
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
      '{"arr": [4, 9, 2, 15, 7]}',
      'cpp'
    );
    expect(res.ok, res.error).toBe(true);
    expect(res.logs.some((l) => l.text.includes('[["a","a","b","b"],["a","a","bb"],["aa","b","b"],["aa","bb"]]'))).toBe(true);
    expect(res.steps.length).toBeGreaterThan(20);
  });
});
