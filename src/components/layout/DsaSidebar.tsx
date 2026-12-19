import { FlaskConical, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { DSA_CATEGORIES, DSA_CATALOG } from '@/engine/catalog/dsaCatalog';
import { cn } from '@/lib/utils';
import type { StudioViewMode } from '@/store/useStudioStore';

interface DsaSidebarProps {
  activeConceptId: string;
  viewMode: StudioViewMode;
  onSelectConcept: (id: string) => void;
  onOpenSandbox: () => void;
}

export function DsaSidebar({
  activeConceptId,
  viewMode,
  onSelectConcept,
  onOpenSandbox,
}: DsaSidebarProps) {
  return (
    <aside
      data-testid="dsa-sidebar"
      className="w-64 h-full shrink-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] flex flex-col overflow-hidden"
    >
      {/* Custom Sandbox Quick Action */}
      <div className="p-2.5 border-b border-[var(--border)] bg-[var(--surface-subtle)]">
        <button
          type="button"
          data-testid="sidebar-sandbox-btn"
          onClick={onOpenSandbox}
          className={cn(
            'w-full flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition-all cursor-pointer',
            viewMode === 'sandbox'
              ? 'border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)] shadow-sm'
              : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]'
          )}
        >
          <span className="flex items-center gap-2">
            <FlaskConical className="h-3.5 w-3.5 text-[var(--dsa-memo)]" />
            Custom Code Sandbox
          </span>
          <Sparkles className="h-3 w-3 text-[var(--dsa-base)]" />
        </button>
      </div>

      {/* All 9 DSA Categories */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
        {DSA_CATEGORIES.map((cat) => {
          const items = DSA_CATALOG.filter((c) => c.category === cat.id);
          return (
            <div key={cat.id}>
              <div className="px-2 mb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                {cat.label}
              </div>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const isActive = viewMode === 'studio' && activeConceptId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-sidebar-concept={item.id}
                      onClick={() => onSelectConcept(item.id)}
                      className={cn(
                        'w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer',
                        isActive
                          ? 'bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold shadow-sm'
                          : 'text-[var(--foreground)]/85 hover:bg-[var(--surface-elevated)]'
                      )}
                    >
                      <span className="truncate">{item.shortTitle}</span>
                      {item.status === 'live' ? (
                        <span
                          className={cn(
                            'h-1.5 w-1.5 rounded-full shrink-0',
                            isActive ? 'bg-[var(--primary-foreground)]' : 'bg-[var(--dsa-returned)]'
                          )}
                          title="Interactive Visualizer Live"
                        />
                      ) : (
                        <Badge
                          variant="muted"
                          className={cn(
                            'text-[9px] px-1 py-0 shrink-0',
                            isActive && 'border-white/30 text-white'
                          )}
                        >
                          Spec
                        </Badge>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
