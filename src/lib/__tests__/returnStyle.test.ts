import { describe, expect, it } from 'vitest';
import { classifyReturnValue } from '../returnStyle';

describe('classifyReturnValue semantic colors', () => {
  it('assigns distinct semantic kinds and CSS tokens for true, false, void, null, numbers, arrays, strings, memo, and pruned', () => {
    const t = classifyReturnValue('returned', 'true')!;
    const f = classifyReturnValue('returned', 'false')!;
    const v = classifyReturnValue('returned', 'void')!;
    const n = classifyReturnValue('returned', 'null')!;
    const pyNone = classifyReturnValue('returned', 'None')!;
    const num = classifyReturnValue('returned', 42)!;
    const baseNum = classifyReturnValue('base', 1)!;
    const arr = classifyReturnValue('returned', '[1,2,3]')!;
    const str = classifyReturnValue('returned', '"abc"')!;
    const memo = classifyReturnValue('memo', 8)!;
    const pruned = classifyReturnValue('pruned', '×')!;

    expect(t.kind).toBe('true');
    expect(f.kind).toBe('false');
    expect(v.kind).toBe('void');
    expect(v.text).toBe('void');
    expect(n.kind).toBe('null');
    expect(pyNone.kind).toBe('null');
    expect(num.kind).toBe('number');
    expect(arr.kind).toBe('array');
    expect(str.kind).toBe('string');
    expect(memo.kind).toBe('memo');
    expect(pruned.kind).toBe('pruned');

    // Verify all primary return value categories map to distinct background colors
    const distinctColors = new Set([t.bg, f.bg, v.bg, n.bg, num.bg, baseNum.bg, arr.bg, str.bg, memo.bg, pruned.bg]);
    expect(distinctColors.size).toBe(10);
  });
});
