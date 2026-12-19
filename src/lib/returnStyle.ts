import type { NodeVisualStatus } from '@/engine/trace/types';

export type ReturnValueKind =
  | 'memo'
  | 'pruned'
  | 'true'
  | 'false'
  | 'void'
  | 'null'
  | 'array'
  | 'number'
  | 'string';

export interface ReturnBadgeMeta {
  kind: ReturnValueKind;
  text: string;
  compactText: string;
  bg: string;
  fg: string;
  badgeStyle: {
    backgroundColor: string;
    color: string;
    borderColor: string;
  };
}

function truncateText(text: string, maxLen: number): string {
  return text.length > maxLen ? `${text.slice(0, maxLen - 1)}…` : text;
}

export function classifyReturnValue(
  status: NodeVisualStatus,
  returnValue?: string | number
): ReturnBadgeMeta | null {
  if (returnValue === undefined && status !== 'pruned') return null;

  if (status === 'pruned') {
    const bg = 'var(--dsa-pruned)';
    return {
      kind: 'pruned',
      text: 'PRUNED',
      compactText: 'PRUNED',
      bg,
      fg: '#ffffff',
      badgeStyle: {
        backgroundColor: 'color-mix(in srgb, var(--dsa-pruned) 20%, transparent)',
        color: bg,
        borderColor: 'color-mix(in srgb, var(--dsa-pruned) 50%, transparent)',
      },
    };
  }

  const raw = String(returnValue ?? 'void').trim();
  const lower = raw.toLowerCase();

  if (status === 'memo') {
    const bg = 'var(--dsa-memo)';
    return {
      kind: 'memo',
      text: truncateText(`MEMO ${raw}`, 22),
      compactText: truncateText(`MEMO ${raw}`, 22),
      bg,
      fg: '#09111a',
      badgeStyle: {
        backgroundColor: 'color-mix(in srgb, var(--dsa-memo) 20%, transparent)',
        color: bg,
        borderColor: 'color-mix(in srgb, var(--dsa-memo) 50%, transparent)',
      },
    };
  }

  let kind: ReturnValueKind;
  let bg: string;
  let fg: string;

  if (lower === 'true' || lower === 'yes') {
    kind = 'true';
    bg = 'var(--ret-true)';
    fg = 'var(--ret-true-fg)';
  } else if (lower === 'false' || lower === 'no') {
    kind = 'false';
    bg = 'var(--ret-false)';
    fg = 'var(--ret-false-fg)';
  } else if (lower === 'void' || lower === 'undefined' || lower === 'ok') {
    kind = 'void';
    bg = 'var(--ret-void)';
    fg = 'var(--ret-void-fg)';
  } else if (
    lower === 'null' ||
    lower === 'none' ||
    lower === 'nullptr' ||
    lower === 'nil' ||
    raw === '×'
  ) {
    kind = 'null';
    bg = 'var(--ret-null)';
    fg = 'var(--ret-null-fg)';
  } else if (raw.startsWith('[') || raw.startsWith('{')) {
    kind = 'array';
    bg = 'var(--ret-arr)';
    fg = 'var(--ret-arr-fg)';
  } else if (typeof returnValue === 'number' || /^-?\d+(\.\d+)?$/.test(raw)) {
    kind = 'number';
    if (status === 'base') {
      bg = 'var(--dsa-base)';
      fg = '#09111a';
    } else {
      bg = 'var(--ret-num)';
      fg = 'var(--ret-num-fg)';
    }
  } else {
    kind = 'string';
    bg = 'var(--ret-str)';
    fg = 'var(--ret-str-fg)';
  }

  const text = kind === 'void' ? 'void' : truncateText(`=> ${raw}`, 22);
  const compactText = kind === 'void' ? 'void' : truncateText(`↳ ${raw}`, 22);

  return {
    kind,
    text,
    compactText,
    bg,
    fg,
    badgeStyle: {
      backgroundColor: `color-mix(in srgb, ${bg} 20%, transparent)`,
      color: bg,
      borderColor: `color-mix(in srgb, ${bg} 55%, transparent)`,
    },
  };
}
