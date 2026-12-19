import { BarChart3, Code2, Database, Grid3X3 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export interface ActiveArrayItem {
  label: string;
  values: number[];
}

export interface ActiveStringItem {
  label: string;
  text: string;
}

export interface ActiveMatrixItem {
  label: string;
  rows: number[][];
}

export interface ActiveMapItem {
  label: string;
  entries: Array<[string, string]>;
}

interface MultiStateVisualizerProps {
  arrays: ActiveArrayItem[];
  strings: ActiveStringItem[];
  matrices: ActiveMatrixItem[];
  maps: ActiveMapItem[];
  scalarLocals: Array<[string, string | number | boolean]>;
  pointerEntries: Array<[string, number]>;
}

export function MultiStateVisualizer({
  arrays,
  strings,
  matrices,
  maps,
  scalarLocals,
  pointerEntries,
}: MultiStateVisualizerProps) {
  const hasAnything =
    arrays.length > 0 ||
    strings.length > 0 ||
    matrices.length > 0 ||
    maps.length > 0 ||
    scalarLocals.length > 0;

  if (!hasAnything) return null;

  return (
    <div
      data-testid="sandbox-multi-stage"
      className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 canvas-grid-bg space-y-4"
    >
      {/* Multiple Arrays */}
      {arrays.length > 0 && (
        <div
          data-testid="sandbox-array-stage"
          className={cn(
            'grid gap-3',
            arrays.length > 1 ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1'
          )}
        >
          {arrays.map((arrItem) => {
            const maxAbs = Math.max(...arrItem.values.map((n) => Math.abs(n)), 1);
            return (
              <div
                key={arrItem.label}
                data-array-label={arrItem.label}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)]/95 p-3 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                    <BarChart3 className="h-3.5 w-3.5 text-[var(--dsa-active)]" />
                    <code className="font-mono text-[var(--dsa-active)]">{arrItem.label}[]</code>
                  </span>
                  <div className="flex flex-wrap items-center gap-1">
                    {pointerEntries.map(([pName, pVal]) => (
                      <Badge key={pName} variant="active" className="text-[10px]">
                        {pName}={pVal}
                      </Badge>
                    ))}
                    <Badge variant="muted" className="text-[10px]">
                      len {arrItem.values.length}
                    </Badge>
                  </div>
                </div>

                <div className="overflow-x-auto pb-1">
                  <div className="flex items-end justify-center gap-1.5 min-w-max h-36 px-1">
                    {arrItem.values.map((val, idx) => {
                      const activePtrs = pointerEntries
                        .filter(([, pVal]) => pVal === idx)
                        .map(([pName]) => pName);
                      const isPointed = activePtrs.length > 0;
                      const isNegative = val < 0;
                      const heightPct = 24 + (Math.abs(val) / maxAbs) * 76;

                      return (
                        <div
                          key={idx}
                          className="flex flex-col items-center justify-end w-10 h-full gap-1"
                        >
                          <div
                            style={{ height: `${heightPct}%` }}
                            className={cn(
                              'w-full rounded-t-lg border-2 flex items-end justify-center pb-1 font-mono text-xs font-bold transition-all',
                              isPointed
                                ? 'bg-[var(--dsa-active)]/25 border-[var(--dsa-active)] text-[var(--dsa-active)] scale-105 shadow-md'
                                : isNegative
                                  ? 'bg-[var(--dsa-pruned)]/15 border-[var(--dsa-pruned)]/50 text-[var(--dsa-pruned)]'
                                  : 'bg-[var(--dsa-returned)]/15 border-[var(--dsa-returned)]/50 text-[var(--dsa-returned)]'
                            )}
                          >
                            {val}
                          </div>
                          <span className="font-mono text-[9px] text-[var(--muted-foreground)]">
                            [{idx}]
                          </span>
                          <div className="min-h-4 flex items-center justify-center gap-0.5">
                            {activePtrs.map((p) => (
                              <span
                                key={p}
                                className="rounded bg-[var(--primary)] px-1 py-0.5 font-mono text-[9px] font-bold text-[var(--primary-foreground)]"
                              >
                                {p}
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Multiple 2D Matrices */}
      {matrices.length > 0 && (
        <div
          data-testid="sandbox-matrix-stage"
          className="grid grid-cols-1 gap-3"
        >
          {matrices.map((mat) => (
            <div
              key={mat.label}
              data-matrix-label={mat.label}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)]/95 p-3 space-y-2.5 overflow-x-auto"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  <Grid3X3 className="h-3.5 w-3.5 text-[var(--dsa-memo)]" />
                  <code className="font-mono text-[var(--dsa-memo)]">{mat.label}[][]</code>
                </span>
                <Badge variant="muted" className="text-[10px]">
                  {mat.rows.length}×{mat.rows[0]?.length ?? 0}
                </Badge>
              </div>
              <div className="inline-grid gap-1 font-mono text-xs">
                {mat.rows.map((row, rIdx) => (
                  <div key={rIdx} className="flex items-center gap-1">
                    <span className="w-6 text-[10px] text-[var(--muted-foreground)] text-right pr-1">
                      r{rIdx}
                    </span>
                    {row.map((cell, cIdx) => (
                      <div
                        key={cIdx}
                        className="h-8 min-w-9 px-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-elevated)]/65 flex items-center justify-center font-semibold"
                      >
                        {cell}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Multiple Strings */}
      {strings.length > 0 && (
        <div
          data-testid="sandbox-string-stage"
          className="space-y-3"
        >
          {strings.map((strItem) => (
            <div
              key={strItem.label}
              data-string-label={strItem.label}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)]/95 p-3 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  <Code2 className="h-3.5 w-3.5 text-[var(--dsa-active)]" />
                  <code className="font-mono text-[var(--dsa-active)]">{strItem.label}</code>
                </span>
                <Badge variant="muted" className="text-[10px]">
                  {strItem.text.length} chars
                </Badge>
              </div>
              <div className="overflow-x-auto pb-1">
                <div className="flex items-center justify-center gap-1.5 min-w-max px-1">
                  {strItem.text.split('').map((ch, idx) => {
                    const activePtrs = pointerEntries
                      .filter(([, pVal]) => pVal === idx)
                      .map(([pName]) => pName);
                    const isPointed = activePtrs.length > 0;

                    return (
                      <div key={idx} className="flex flex-col items-center gap-1">
                        <div
                          className={cn(
                            'h-10 w-9 rounded-lg border-2 flex items-center justify-center font-mono text-sm font-bold transition-all',
                            isPointed
                              ? 'bg-[var(--dsa-active)]/22 border-[var(--dsa-active)] text-[var(--dsa-active)] scale-105 shadow-md'
                              : 'bg-[var(--surface-elevated)]/60 border-[var(--border-strong)] text-[var(--foreground)]'
                          )}
                        >
                          {ch}
                        </div>
                        <span className="font-mono text-[9px] text-[var(--muted-foreground)]">
                          [{idx}]
                        </span>
                        <div className="min-h-4 flex items-center justify-center gap-0.5">
                          {activePtrs.map((p) => (
                            <span
                              key={p}
                              className="rounded bg-[var(--primary)] px-1 py-0.5 font-mono text-[9px] font-bold text-[var(--primary-foreground)]"
                            >
                              {p}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Multiple Hash Maps / Objects */}
      {maps.length > 0 && (
        <div
          data-testid="sandbox-map-stage"
          className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
        >
          {maps.map((m) => (
            <div
              key={m.label}
              data-map-label={m.label}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)]/95 p-3 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  <Database className="h-3.5 w-3.5 text-[var(--dsa-memo)]" />
                  <code className="font-mono text-[var(--dsa-memo)]">{m.label} {'{}'}</code>
                </span>
                <Badge variant="muted" className="text-[10px]">
                  {m.entries.length} entries
                </Badge>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {m.entries.length === 0 ? (
                  <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
                    empty
                  </span>
                ) : (
                  m.entries.map(([mk, mv]) => (
                    <span
                      key={mk}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--dsa-memo)]/40 bg-[var(--dsa-memo)]/10 px-2 py-0.5 font-mono text-[11px]"
                    >
                      <span className="text-[var(--muted-foreground)]">{mk}</span>
                      <span>→</span>
                      <span className="font-bold text-[var(--dsa-memo)]">{mv}</span>
                    </span>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* All Scalar Variables */}
      {scalarLocals.length > 0 && (
        <div
          data-testid="sandbox-scalars-stage"
          className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pt-1"
        >
          {scalarLocals.map(([k, v]) => (
            <div
              key={k}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
            >
              <div className="text-[10px] font-mono text-[var(--muted-foreground)] truncate">
                {k}
              </div>
              <div className="mt-0.5 font-mono text-sm font-bold text-[var(--dsa-base)] truncate">
                {String(v)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
