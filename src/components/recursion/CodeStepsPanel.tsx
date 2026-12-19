import { motion } from 'motion/react';
import { Code2, ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { tokenizeCodeLine } from '@/engine/trace/syntax';
import type { CodeLanguage } from '@/engine/trace/types';
import { cn } from '@/lib/utils';

const TOKEN_COLOR: Record<string, string> = {
  keyword: 'var(--syn-keyword)',
  fn: 'var(--syn-fn)',
  num: 'var(--syn-num)',
  str: 'var(--syn-str)',
  op: 'var(--syn-op)',
  comment: 'var(--syn-comment)',
  var: 'var(--syn-var)',
};

const LANG_OPTIONS: Array<{ id: CodeLanguage; label: string }> = [
  { id: 'ts', label: 'TS' },
  { id: 'py', label: 'Python' },
  { id: 'cpp', label: 'C++' },
  { id: 'java', label: 'Java' },
  { id: 'pseudo', label: 'Pseudo' },
];

interface CodeStepsPanelProps {
  code: Record<CodeLanguage, string[]>;
  activeLine: number;
  message: string;
  expressionEval?: string;
  localsLabel: string;
  locals: Record<string, string | number | boolean>;
  language: CodeLanguage;
  onLanguageChange: (lang: CodeLanguage) => void;
  hideLanguageSwitcher?: boolean;
}

export function CodeStepsPanel({
  code,
  activeLine,
  message,
  expressionEval,
  localsLabel,
  locals,
  language,
  onLanguageChange,
  hideLanguageSwitcher = false,
}: CodeStepsPanelProps) {
  const lines = code[language] ?? code.ts;
  const entries = Object.entries(locals);

  return (
    <div
      data-testid="code-steps-panel"
      className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden"
    >
      {/* Header + 5-Language Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-3.5 py-2.5 bg-[var(--surface-subtle)]">
        <div className="flex items-center gap-2">
          <Code2 className="h-4 w-4 text-[var(--dsa-active)]" />
          <span className="text-xs font-semibold">Code Steps Tracer</span>
          <Badge variant="active" className="text-[10px]">
            Line {activeLine}
          </Badge>
        </div>

        {!hideLanguageSwitcher && (
          <div className="flex flex-wrap items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0.5">
            {LANG_OPTIONS.map((opt) => {
              const active = language === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-lang-tab={opt.id}
                  onClick={() => onLanguageChange(opt.id)}
                  className={cn(
                    'relative rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                    active
                      ? 'text-[var(--primary-foreground)]'
                      : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="code-lang-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-md bg-[var(--primary)]"
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Active Variables Watch Strip */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-[11px]">
        <span className="text-[var(--muted-foreground)] mr-1 font-medium">{localsLabel}:</span>
        {entries.length > 0 ? (
          entries.map(([k, v]) => (
            <span
              key={k}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)]/70 px-1.5 py-0.5 font-mono text-[11px]"
            >
              <span className="text-[var(--muted-foreground)]">{k}=</span>
              <span className="text-[var(--dsa-active)] font-semibold">{String(v)}</span>
            </span>
          ))
        ) : (
          <Badge variant="returned">Finished</Badge>
        )}
      </div>

      {/* Synchronized Code Lines (Scrollable vertically & horizontally) */}
      <div className="relative max-h-[420px] overflow-y-auto overflow-x-auto py-2 font-mono text-[12px] leading-6">
        {lines.map((lineText, idx) => {
          const lineNumber = idx + 1;
          const isActive = activeLine === lineNumber;
          const tokens = tokenizeCodeLine(lineText);

          return (
            <div key={lineNumber} className="relative">
              <div
                data-code-line={lineNumber}
                data-active-line={isActive ? 'true' : 'false'}
                className={cn(
                  'relative flex items-center px-3 py-0.5 transition-colors',
                  isActive ? 'text-[var(--foreground)]' : 'text-[var(--foreground)]/80'
                )}
              >
                {isActive && (
                  <motion.div
                    layoutId="active-code-line"
                    transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                    className="absolute inset-0 border-l-2 border-[var(--dsa-active)] bg-[var(--dsa-active)]/12"
                  />
                )}

                <span
                  className={cn(
                    'relative z-10 w-6 shrink-0 select-none text-right pr-3 text-[11px]',
                    isActive
                      ? 'text-[var(--dsa-active)] font-bold'
                      : 'text-[var(--muted-foreground)]/60'
                  )}
                >
                  {lineNumber}
                </span>

                <pre className="relative z-10 whitespace-pre font-mono">
                  {tokens.map((tok, tIdx) => (
                    <span
                      key={tIdx}
                      style={{ color: TOKEN_COLOR[tok.kind] ?? 'var(--syn-var)' }}
                    >
                      {tok.text}
                    </span>
                  ))}
                </pre>
              </div>

              {isActive && (
                <motion.div
                  initial={{ opacity: 0, y: -3 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16 }}
                  className="mx-3 my-1 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--dsa-active)]/35 bg-[var(--dsa-active)]/10 px-2.5 py-1.5 text-[11px] font-sans"
                >
                  <span className="flex items-center gap-1.5 text-[var(--foreground)]">
                    <ArrowRight className="h-3 w-3 shrink-0 text-[var(--dsa-active)]" />
                    <span>{message}</span>
                  </span>
                  {expressionEval && (
                    <code className="rounded bg-[var(--surface)]/90 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-[var(--dsa-base)] border border-[var(--border)]">
                      {expressionEval}
                    </code>
                  )}
                </motion.div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
