import { describe, expect, it } from 'vitest';
import { NON_RECURSION_CONCEPT_MAP } from '../liveRegistry';
import { RECURSION_ALGORITHMS } from '../recursion';
import {
  CUSTOM_TEMPLATES,
  executeCustomTraceSync,
  instrumentCustomCode,
  type SandboxLanguage,
} from '@/engine/sandbox/customTracer';
import {
  SANDBOX_EXAMPLE,
  transpileToTraceableJs,
} from '@/engine/sandbox/multiLangAdapter';
import {
  PLAYBACK_SPEEDS,
  buildUrlQueryString,
  parseUrlQueryParams,
} from '@/lib/preferences';

describe('All-DSA Trace Engines (5-Language Line Alignment + Sandbox)', () => {
  it('aligns TS, Python, C++, Java, and Pseudo line bounds across all recursion algorithms', () => {
    for (const algo of RECURSION_ALGORITHMS) {
      const steps = algo.generateTrace(algo.defaultInput);
      const maxLine = Math.min(
        algo.code.ts.length,
        algo.code.py.length,
        algo.code.cpp.length,
        algo.code.java.length,
        algo.code.pseudo.length
      );
      for (const s of steps) {
        expect(s.line).toBeGreaterThanOrEqual(1);
        expect(s.line).toBeLessThanOrEqual(maxLine);
      }
    }
  });

  it('aligns 5-language line bounds and validates outputs across all non-recursion DSA modules', () => {
    for (const [id, def] of Object.entries(NON_RECURSION_CONCEPT_MAP)) {
      const steps = def.generateTrace(def.defaultParam);
      expect(steps.length, `${id} steps`).toBeGreaterThan(2);
      const maxLine = Math.min(
        def.code.ts.length,
        def.code.py.length,
        def.code.cpp.length,
        def.code.java.length,
        def.code.pseudo.length
      );
      for (const s of steps) {
        expect(s.line, `${id} step ${s.stepIndex}`).toBeGreaterThanOrEqual(1);
        expect(s.line, `${id} step ${s.stepIndex}`).toBeLessThanOrEqual(maxLine);
      }
    }

    const qs = NON_RECURSION_CONCEPT_MAP.quickSort.generateTrace(5, [9, 2, 7, 1, 5]);
    const qsLast = qs[qs.length - 1];
    expect(qsLast.kind === 'array' && qsLast.array).toEqual([1, 2, 5, 7, 9]);

    const bs = NON_RECURSION_CONCEPT_MAP.binarySearch.generateTrace(37);
    const bsLast = bs[bs.length - 1];
    expect(bsLast.kind === 'array' && bsLast.foundIndex).toBe(5);

    const dp = NON_RECURSION_CONCEPT_MAP.coinChangeDp.generateTrace(6);
    const dpLast = dp[dp.length - 1];
    expect(dpLast.kind === 'dp' && dpLast.dp[6]).toBe(2);
  });

  it('traces custom user JS code with custom JSON input and guards infinite loops', () => {
    const res = executeCustomTraceSync(
      `function power(x, n) {
  if (n === 0) return 1;
  return x * power(x, n - 1);
}
log("ans", power(input.x, input.n));`,
      '{"x": 3, "n": 3}'
    );
    expect(res.ok).toBe(true);
    expect(res.steps.length).toBeGreaterThan(4);
    expect(res.logs.some((l) => l.text.includes('ans 27'))).toBe(true);

    const infRes = executeCustomTraceSync(
      `while (true) { log("loop"); }`,
      '{}'
    );
    expect(infRes.ok).toBe(false);
    expect(infRes.error).toContain('exceeded');
  });

  it('executes all 4 custom sandbox templates across JS/TS, Python, C++, and Java', () => {
    const langs: SandboxLanguage[] = ['js', 'py', 'cpp', 'java'];
    for (const tpl of CUSTOM_TEMPLATES) {
      for (const lang of langs) {
        const res = executeCustomTraceSync(tpl.code[lang], tpl.inputJson, lang);
        const debugCode = res.ok
          ? ''
          : '\n' + instrumentCustomCode(transpileToTraceableJs(tpl.code[lang], lang));
        expect(res.ok, `${tpl.id} [${lang}] error: ${res.error}${debugCode}`).toBe(true);
        expect(res.steps.length, `${tpl.id} [${lang}] steps`).toBeGreaterThan(2);
        expect(res.logs.length, `${tpl.id} [${lang}] logs`).toBeGreaterThan(0);
      }
    }
  }, 15_000);

  it('builds and parses URL query params cleanly and includes slow playback speeds', () => {
    expect(PLAYBACK_SPEEDS).toContain(0.1);
    expect(PLAYBACK_SPEEDS).toContain(0.25);
    expect(PLAYBACK_SPEEDS).toContain(0.75);

    const qs = buildUrlQueryString({
      view: 'studio',
      topic: 'nQueens',
      lang: 'cpp',
      theme: 'tokyo-night',
      speed: 0.25,
      n: 4,
      step: 5,
    });
    expect(qs).toContain('view=studio');
    expect(qs).toContain('topic=nQueens');
    expect(qs).toContain('speed=0.25');

    const parsed = parseUrlQueryParams(qs);
    expect(parsed.view).toBe('studio');
    expect(parsed.topic).toBe('nQueens');
    expect(parsed.lang).toBe('cpp');
    expect(parsed.theme).toBe('tokyo-night');
    expect(parsed.speed).toBe(0.25);
    expect(parsed.n).toBe(4);
    expect(parsed.step).toBe(5);
  });

  it('handles full C++ #include/using/main() and Java public class Main boilerplate', () => {
    const cppRes = executeCustomTraceSync(
      `#include <iostream>
using namespace std;

int fib(int n) {
  if (n <= 1) return n;
  return fib(n - 1) + fib(n - 2);
}

int main() {
  std::cout << "fib(4) = " << fib(4) << std::endl;
  return 0;
}`,
      '{}',
      'cpp'
    );
    expect(cppRes.ok, cppRes.error).toBe(true);
    expect(cppRes.logs.some((l) => l.text.includes('fib(4) = 3'))).toBe(true);

    const javaRes = executeCustomTraceSync(
      `import java.util.*;
public class Main {
  static int fact(int n) {
    if (n <= 1) return 1;
    return n * fact(n - 1);
  }
  public static void main(String[] args) {
    System.out.println("fact(4)=" + fact(4));
  }
}`,
      '{}',
      'java'
    );
    expect(javaRes.ok, javaRes.error).toBe(true);
    expect(javaRes.logs.some((l) => l.text.includes('fact(4)=24'))).toBe(true);

    const kadaneRes = executeCustomTraceSync(
      `#include <iostream>
#include <vector>
#include <algorithm>

using namespace std;

int maxSubArraySum(const vector<int>& nums) {
    // Initialize with the first element to handle arrays with all negative numbers
    int currentMax = nums[0];
    int globalMax = nums[0];

    for (size_t i = 1; i < nums.size(); ++i) {
        // Either extend the existing subarray or start a new one at the current element
        currentMax = max(nums[i], currentMax + nums[i]);
        
        // Update the overall maximum found so far
        globalMax = max(globalMax, currentMax);
    }

    return globalMax;
}

int main() {
    vector<int> arr = {-2, 1, -3, 4, -1, 2, 1, -5, 4};
    
    cout << "Maximum Contiguous Subarray Sum: " << maxSubArraySum(arr) << endl;
    
    return 0;
}`,
      '{}',
      'cpp'
    );
    expect(kadaneRes.ok, kadaneRes.error).toBe(true);
    expect(kadaneRes.arraySnapshots.length).toBeGreaterThan(0);
    expect(
      kadaneRes.steps.some(
        (s) => s.callStack.some((f) => 'currentMax' in f.vars && 'globalMax' in f.vars)
      )
    ).toBe(true);
    expect(
      kadaneRes.logs.some((l) => l.text.includes('Maximum Contiguous Subarray Sum: 6'))
    ).toBe(true);
  });

  it('executes the single starter SANDBOX_EXAMPLE across JS/TS, Python, C++, and Java', () => {
    const langs: SandboxLanguage[] = ['js', 'py', 'cpp', 'java'];
    for (const lang of langs) {
      const res = executeCustomTraceSync(
        SANDBOX_EXAMPLE.code[lang],
        SANDBOX_EXAMPLE.inputJson,
        lang
      );
      expect(res.ok, `[${lang}] ${res.error}`).toBe(true);
      expect(res.arraySnapshots.length, `[${lang}] auto array`).toBeGreaterThan(0);
      expect(
        res.logs.some((l) => l.text.includes('Max = 15')),
        `[${lang}] logs: ${JSON.stringify(res.logs)}`
      ).toBe(true);
    }
  });

  it('executes Python Kadane snippet with for-in slicing, f-string, max(), and __main__', () => {
    const pyKadane = executeCustomTraceSync(
      `def max_subarray_sum(nums):
    # Initialize with the first element to handle arrays with all negative numbers
    current_max = nums[0]
    global_max = nums[0]

    # Iterate through the rest of the array
    for num in nums[1:]:
        # Either extend the existing subarray or start a new one
        current_max = max(num, current_max + num)
        
        # Update the overall maximum found so far
        global_max = max(global_max, current_max)

    return global_max

if __name__ == "__main__":
    arr = [-2, 1, -3, 4, -1, 2, 1, -5, 4]
    print(f"Maximum Contiguous Subarray Sum: {max_subarray_sum(arr)}")`,
      '{}',
      'py'
    );
    expect(pyKadane.ok, pyKadane.error).toBe(true);
    expect(pyKadane.arraySnapshots.length).toBeGreaterThan(0);
    const numPtrIndices = Object.values(pyKadane.stepPointers)
      .map((p) => p.num)
      .filter((v) => v !== undefined);
    expect(numPtrIndices).toContain(1);
    expect(numPtrIndices).toContain(8);
    expect(
      pyKadane.logs.some((l) => l.text.includes('Maximum Contiguous Subarray Sum: 6'))
    ).toBe(true);
  });

  it('executes C++ isPalindrome with trailing inline comment, .length(), and string character strip', () => {
    const palRes = executeCustomTraceSync(
      `#include <iostream>
#include <string>

using namespace std;

bool isPalindrome(const string& s) {
    int left = 0;
    int right = s.length() - 1;

    while (left < right) {
        if (s[left] != s[right]) {
            return false; // Mismatch found
        }
        left++;
        right--;
    }
    return true;
}

int main() {
    string word = "racecar";
    cout << word << " is palindrome: " << (isPalindrome(word) ? "Yes" : "No") << endl;
    return 0;
}`,
      '{}',
      'cpp'
    );
    expect(palRes.ok, palRes.error).toBe(true);
    expect(palRes.stringSnapshots.length).toBeGreaterThan(0);
    expect(palRes.logs.some((l) => l.text.includes('racecar is palindrome: Yes'))).toBe(true);
  });
});
