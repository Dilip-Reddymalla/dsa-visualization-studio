import type { CodeLanguage, RecursionTraceStep } from '@/engine/trace/types';

export type SandboxLanguage = 'js' | 'py' | 'cpp' | 'java';

export interface MultiVisualHistory {
  arrays: Record<string, Array<{ stepIndex: number; values: number[] }>>;
  strings: Record<string, Array<{ stepIndex: number; text: string }>>;
  matrices: Record<string, Array<{ stepIndex: number; rows: number[][] }>>;
  maps: Record<string, Array<{ stepIndex: number; entries: Array<[string, string]> }>>;
}

export interface CustomSandboxResult {
  ok: boolean;
  steps: RecursionTraceStep[];
  logs: Array<{ stepIndex: number; text: string }>;
  returnValue?: string;
  error?: string;
  errorLine?: number;
  warnings?: string[];
  codeLines: string[];
  arraySnapshots: Array<{ stepIndex: number; array: number[]; label?: string }>;
  stringSnapshots: Array<{ stepIndex: number; text: string; label?: string }>;
  visualHistory: MultiVisualHistory;
  stepPointers: Record<number, Record<string, number>>;
}

export interface LanguageAdapter {
  id: SandboxLanguage;
  label: string;
  syntaxLang: CodeLanguage;
  exampleCode: string;
  validateSyntax?: (source: string) => string | null;
  transpileToJs: (source: string) => string;
}
