import { useMemo, useState } from 'react';
import { Search, FlaskConical, ArrowRight } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { DSA_CATEGORIES, DSA_CATALOG } from '@/engine/catalog/dsaCatalog';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectConcept: (id: string) => void;
  onOpenSandbox: () => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  onSelectConcept,
  onOpenSandbox,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return DSA_CATALOG;
    return DSA_CATALOG.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.tagline.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setQuery('');
        onOpenChange(next);
      }}
    >
      <DialogContent className="p-0 overflow-hidden max-w-xl">
        <div className="flex items-center gap-2.5 border-b border-[var(--border)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--muted-foreground)]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search any DSA concept (e.g. Recursion, QuickSort, BFS, DP, BST)..."
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--muted-foreground)]"
          />
        </div>

        <div className="max-h-[360px] overflow-y-auto p-2 space-y-1">
          <button
            type="button"
            onClick={() => {
              onOpenSandbox();
              onOpenChange(false);
            }}
            className="w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-left hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <FlaskConical className="h-4 w-4 text-[var(--dsa-memo)]" />
              <div>
                <div className="text-xs font-semibold">Custom Code & Input Sandbox</div>
                <div className="text-[11px] text-[var(--muted-foreground)]">
                  Write your own JS function & JSON input with live line + tree tracing
                </div>
              </div>
            </div>
            <Badge variant="memo">Sandbox</Badge>
          </button>

          {filtered.map((item) => {
            const cat = DSA_CATEGORIES.find((c) => c.id === item.category);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectConcept(item.id);
                  onOpenChange(false);
                }}
                className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer group"
              >
                <div className="min-w-0 pr-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold truncate">{item.title}</span>
                    <span className="text-[10px] text-[var(--muted-foreground)]">
                      · {cat?.label}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--muted-foreground)] truncate">
                    {item.tagline}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant={item.status === 'live' ? 'returned' : 'muted'}>
                    {item.status === 'live' ? 'Live' : 'Spec'}
                  </Badge>
                  <ArrowRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-[var(--primary)]" />
                </div>
              </button>
            );
          })}

          {filtered.length === 0 && (
            <div className="py-8 text-center text-xs text-[var(--muted-foreground)]">
              No matching DSA concepts found for "{query}"
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
