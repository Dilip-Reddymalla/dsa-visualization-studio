import { Clock, Layers, Lightbulb, Compass } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DSA_CATEGORIES, type DsaConceptEntry } from '@/engine/catalog/dsaCatalog';

interface RoadmapConceptPanelProps {
  concept: DsaConceptEntry;
  onExploreLive: () => void;
}

export function RoadmapConceptPanel({ concept, onExploreLive }: RoadmapConceptPanelProps) {
  const category = DSA_CATEGORIES.find((c) => c.id === concept.category);

  return (
    <div
      data-testid="roadmap-concept-panel"
      className="flex h-full items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 canvas-grid-bg"
    >
      <div className="max-w-xl w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-6 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="muted">{category?.label}</Badge>
          <Badge variant="base">Architecture Spec · Ready to Implement</Badge>
        </div>

        <div>
          <h2 className="font-display text-xl font-bold">{concept.title}</h2>
          <p className="mt-1 text-xs text-[var(--muted-foreground)]">{concept.tagline}</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted-foreground)]">
              <Clock className="h-3.5 w-3.5 text-[var(--dsa-base)]" /> Time Complexity
            </div>
            <div className="mt-1 font-mono text-sm font-semibold">{concept.timeComplexity}</div>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted-foreground)]">
              <Layers className="h-3.5 w-3.5 text-[var(--dsa-memo)]" /> Space Complexity
            </div>
            <div className="mt-1 font-mono text-sm font-semibold">{concept.spaceComplexity}</div>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--dsa-active)]/30 bg-[var(--dsa-active)]/10 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--dsa-active)]">
            <Lightbulb className="h-3.5 w-3.5" /> Core Intuition
          </div>
          <p className="mt-1 text-xs leading-relaxed">{concept.keyInsight}</p>
        </div>

        <div>
          <div className="text-[11px] uppercase tracking-wider text-[var(--muted-foreground)] mb-1.5">
            Real-World Applications
          </div>
          <ul className="space-y-1">
            {concept.realWorldUses.map((u) => (
              <li key={u} className="text-xs flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--dsa-memo)]" />
                <span>{u}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="pt-2 flex items-center justify-between border-t border-[var(--border)]">
          <span className="text-[11px] text-[var(--muted-foreground)]">
            12 live interactive visualizers already active across 6 DSA families
          </span>
          <Button size="sm" onClick={onExploreLive}>
            <Compass className="h-3.5 w-3.5" /> Browse Live Visualizers
          </Button>
        </div>
      </div>
    </div>
  );
}
