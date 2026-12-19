import type { LiveConceptDefinition, StackAlgorithmStep } from '@/engine/trace/studioTypes';

export const monotonicStackConcept: LiveConceptDefinition = {
  id: 'monotonicStack',
  paramLabel: 'Array Size',
  minParam: 4,
  maxParam: 8,
  defaultParam: 6,
  supportsCustomArray: true,
  defaultCustomArray: [2, 1, 5, 3, 6, 4],
  code: {
    ts: [
      'function nextGreater(nums: number[]): number[] {',
      '  const res = Array(nums.length).fill(-1);',
      '  const stack: number[] = []; // monotonic decreasing indices',
      '  for (let i = 0; i < nums.length; i++) {',
      '    while (stack.length && nums[i] > nums[stack.at(-1)!]) {',
      '      const idx = stack.pop()!; res[idx] = nums[i];',
      '    }',
      '    stack.push(i);',
      '  }',
      '  return res;',
      '}',
    ],
    py: [
      'def next_greater(nums: list[int]) -> list[int]:',
      '  res = [-1] * len(nums)',
      '  stack = [] # monotonic decreasing indices',
      '  for i in range(len(nums)):',
      '    while stack and nums[i] > nums[stack[-1]]:',
      '      idx = stack.pop(); res[idx] = nums[i]',
      '    # stack order restored',
      '    stack.append(i)',
      '  # done',
      '  return res',
    ],
    cpp: [
      'vector<int> nextGreater(vector<int>& nums) {',
      '  vector<int> res(nums.size(), -1);',
      '  stack<int> st; // monotonic decreasing indices',
      '  for (int i = 0; i < nums.size(); i++) {',
      '    while (!st.empty() && nums[i] > nums[st.top()]) {',
      '      int idx = st.top(); st.pop(); res[idx] = nums[i];',
      '    }',
      '    st.push(i);',
      '  }',
      '  return res;',
      '}',
    ],
    java: [
      'int[] nextGreater(int[] nums) {',
      '  int[] res = new int[nums.length]; Arrays.fill(res, -1);',
      '  Stack<Integer> st = new Stack<>(); // decreasing indices',
      '  for (int i = 0; i < nums.length; i++) {',
      '    while (!st.isEmpty() && nums[i] > nums[st.peek()]) {',
      '      int idx = st.pop(); res[idx] = nums[i];',
      '    }',
      '    st.push(i);',
      '  }',
      '  return res;',
      '}',
    ],
    pseudo: [
      'fn nextGreater(nums):',
      '  res = [-1, ..., -1]',
      '  stack = []  // decreasing values',
      '  for i = 0 to len(nums) - 1:',
      '    while stack not empty and nums[i] > nums[top]:',
      '      idx = stack.pop(); res[idx] = nums[i]',
      '    end while',
      '    stack.push(i)',
      '  end for',
      '  return res',
    ],
  },
  generateTrace: (param, customArray) => {
    const n = Math.max(4, Math.min(8, Math.round(param)));
    const seed = [2, 1, 5, 3, 6, 4, 8, 3];
    const array =
      customArray && customArray.length >= 2
        ? customArray.slice(0, 12)
        : seed.slice(0, n);
    const result: Array<number | null> = Array(n).fill(-1);
    const stack: Array<{ index: number; value: number }> = [];
    const steps: StackAlgorithmStep[] = [];
    let pushes = 0;
    let pops = 0;

    const pushStep = (
      op: string,
      line: number,
      message: string,
      activeIndex: number,
      expressionEval?: string,
      poppedIndex: number | null = null
    ) => {
      steps.push({
        kind: 'stack',
        stepIndex: steps.length,
        op,
        line,
        message,
        expressionEval,
        locals: {
          i: activeIndex,
          'nums[i]': activeIndex >= 0 && activeIndex < array.length ? array[activeIndex] : '-',
          stackLen: stack.length,
        },
        array,
        activeIndex,
        stack: stack.map((s) => ({ ...s })),
        result: [...result],
        poppedIndex,
        metrics: {
          items: [
            { label: 'Pushes', value: pushes, tone: 'active' },
            { label: 'Pops', value: pops, tone: 'base' },
            { label: 'Stack Size', value: stack.length, tone: 'memo' },
          ],
        },
      });
    };

    pushStep('EVAL', 2, `Initialize result = [-1, ...] and empty monotonic stack`, -1);

    for (let i = 0; i < array.length; i++) {
      pushStep(
        'EVAL',
        4,
        `Inspect nums[${i}] = ${array[i]}`,
        i,
        `i = ${i}, val = ${array[i]}`
      );

      while (stack.length > 0 && array[i] > stack[stack.length - 1].value) {
        const top = stack[stack.length - 1];
        pushStep(
          'COMPARE',
          5,
          `${array[i]} > stack top ${top.value} (idx ${top.index}) → must pop!`,
          i,
          `${array[i]} > ${top.value} → true`
        );

        stack.pop();
        pops += 1;
        result[top.index] = array[i];
        pushStep(
          'POP',
          6,
          `Pop index ${top.index} (${top.value}) → Next Greater is ${array[i]}`,
          i,
          `res[${top.index}] = ${array[i]}`,
          top.index
        );
      }

      stack.push({ index: i, value: array[i] });
      pushes += 1;
      pushStep(
        'PUSH',
        8,
        `Push index ${i} (${array[i]}) onto stack`,
        i,
        `stack.push(${i}:${array[i]})`
      );
    }

    pushStep(
      'COMPLETE',
      10,
      `Monotonic Stack complete → [${result.join(', ')}]`,
      -1,
      `[${result.join(', ')}]`
    );

    return steps;
  },
};
