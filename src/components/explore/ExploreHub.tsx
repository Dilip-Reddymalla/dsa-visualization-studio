import { useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Binary,
  Code2,
  Compass,
  Cpu,
  FlaskConical,
  GitBranch,
  GitFork,
  Hash,
  Layers,
  Network,
  RotateCw,
  Search,
  Shapes,
  Sparkles,
  Table2,
  Timer,
  type LucideIcon,
} from 'lucide-react';
import { StudioLogo } from '@/components/brand/StudioLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DSA_CATEGORIES,
  DSA_CATALOG,
  type DsaCategoryId,
  type DsaConceptEntry,
} from '@/engine/catalog/dsaCatalog';
import { cn } from '@/lib/utils';

const CATEGORY_ICON: Record<DsaCategoryId, LucideIcon> = {
  recursion: GitFork,
  linear: Layers,
  sorting: Binary,
  trees: GitBranch,
  graphs: Network,
  dp: Table2,
  hashing: Hash,
  strings: Code2,
  geometry: Shapes,
};

interface ExploreHubProps {
  selectedCategory: 'all' | DsaCategoryId;
  onSelectCategory: (cat: 'all' | DsaCategoryId) => void;
  onSelectConcept: (id: string) => void;
  onOpenSandbox: () => void;
  onOpenCommandPalette: () => void;
}

function TopicFlipCard({
  concept,
  onLaunch,
}: {
  concept: DsaConceptEntry;
  onLaunch: (id: string) => void;
}) {
  const [flipped, setFlipped] = useState(false);

  return (
    <div
      data-topic-card={concept.id}
      className="relative min-h-[268px] sm:min-h-[244px] cursor-pointer"
      style={{ perspective: '1100px' }}
      onClick={() => setFlipped((f) => !f)}
    >
      <motion.div
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        style={{ transformStyle: 'preserve-3d' }}
        className="relative h-full min-h-[268px] sm:min-h-[244px] w-full"
      >
        {/* Front */}
        <div
          style={{ backfaceVisibility: 'hidden' }}
          className="absolute inset-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col justify-between hover:border-[var(--border-strong)] transition-colors shadow-sm"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <Badge variant={concept.status === 'live' ? 'returned' : 'muted'}>
                {concept.status === 'live' ? 'Live Interactive' : 'Spec Preview'}
              </Badge>
              <span className="inline-flex items-center gap-1 text-[10px] text-[var(--muted-foreground)]">
                <RotateCw className="h-3 w-3" /> Flip details
              </span>
            </div>

            <h4 className="mt-2.5 font-display text-sm font-bold leading-snug">
              {concept.title}
            </h4>
            <p className="mt-1.5 text-xs text-[var(--muted-foreground)] leading-relaxed">
              {concept.tagline}
            </p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
            <span className="font-mono text-[11px] text-[var(--dsa-active)]">
              {concept.timeComplexity}
            </span>
            <Button
              size="sm"
              data-launch-topic={concept.id}
              variant={concept.status === 'live' ? 'default' : 'secondary'}
              onClick={(e) => {
                e.stopPropagation();
                onLaunch(concept.id);
              }}
            >
              Visualize <ArrowRight className="h-3 w-3" />
            </Button>
          </div>
        </div>

        {/* Back */}
        <div
          style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
          className="absolute inset-0 rounded-2xl border border-[var(--primary)]/40 bg-[var(--surface-elevated)] p-4 flex flex-col justify-between shadow-md"
        >
          <div>
            <div className="flex items-center justify-between">
              <Badge variant="active">Key Insight</Badge>
              <span className="text-[10px] font-mono text-[var(--muted-foreground)]">
                Space: {concept.spaceComplexity}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[var(--foreground)]">
              {concept.keyInsight}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1">
              {concept.realWorldUses.slice(0, 2).map((u) => (
                <span
                  key={u}
                  className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] text-[var(--muted-foreground)]"
                >
                  {u}
                </span>
              ))}
            </div>
          </div>

          <Button
            size="sm"
            className="w-full"
            onClick={(e) => {
              e.stopPropagation();
              onLaunch(concept.id);
            }}
          >
            Open Topic Visualizer <ArrowRight className="h-3 w-3" />
          </Button>
        </div>
      </motion.div>
    </div>
  );
}

export function ExploreHub({
  selectedCategory,
  onSelectCategory,
  onSelectConcept,
  onOpenSandbox,
  onOpenCommandPalette,
}: ExploreHubProps) {
  const topicsSectionRef = useRef<HTMLDivElement>(null);

  const visibleConcepts =
    selectedCategory === 'all'
      ? DSA_CATALOG
      : DSA_CATALOG.filter((c) => c.category === selectedCategory);

  const selectedCatMeta =
    selectedCategory === 'all'
      ? null
      : DSA_CATEGORIES.find((c) => c.id === selectedCategory) ?? null;

  const liveCount = DSA_CATALOG.filter((c) => c.status === 'live').length;

  const handleSelectCategory = (catId: 'all' | DsaCategoryId) => {
    onSelectCategory(catId);
    topicsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div
      data-testid="explore-hub"
      className="flex-1 min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3 sm:p-5 space-y-5 sm:space-y-7"
    >
      {/* 1. Hero + Telemetry Overview */}
      <section className="rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-4 sm:p-6 shadow-sm space-y-4 sm:space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3">
              <StudioLogo size={42} />
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--primary)]/35 bg-[var(--primary)]/10 px-3 py-1 text-[11px] font-medium text-[var(--primary)]">
                <Sparkles className="h-3 w-3" />
                100% Frontend-Only · Zero Backend · Deterministic Step Engine
              </div>
            </div>
            <h2 className="mt-3 font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Master Every Data Structure & Algorithm Visually
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">
              Explore concept by concept, then drill into any topic with synchronized line-by-line code execution across{' '}
              <span className="text-[var(--foreground)] font-medium">
                TypeScript, Python, C++, Java & Pseudocode
              </span>
              , interactive Call Trees, Arrays, Stacks, Graphs, DP tables, and a Web Worker Custom Code Sandbox.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button variant="outline" onClick={onOpenCommandPalette}>
              <Search className="h-4 w-4" />
              Search Topic (Ctrl+K)
            </Button>
            <Button variant="secondary" onClick={onOpenSandbox}>
              <FlaskConical className="h-4 w-4 text-[var(--dsa-memo)]" />
              Custom Code Sandbox
            </Button>
            <Button onClick={() => handleSelectCategory('recursion')}>
              Start Concept-by-Concept <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Studio Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2 border-t border-[var(--border)]">
          {[
            { label: 'DSA Concepts', value: `${DSA_CATEGORIES.length} Families` },
            { label: 'Catalog Topics', value: `${DSA_CATALOG.length} Topics` },
            { label: 'Live Visualizers', value: `${liveCount} Active` },
            { label: 'Code Languages', value: 'TS · Py · C++ · Java' },
            { label: 'Custom Execution', value: 'Web Worker Sandbox' },
            { label: 'Studio Themes', value: '4 Curated Palettes' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2"
            >
              <div className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]">
                {stat.label}
              </div>
              <div className="mt-0.5 font-mono text-xs font-semibold text-[var(--dsa-active)]">
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Studio Architecture & Feature Highlights */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {[
          {
            icon: Timer,
            title: 'Time-Travel Trace Tape',
            desc: 'Play, pause, step forward/back, scrub to any step, or click any tree node to jump straight to that call or return.',
          },
          {
            icon: Code2,
            title: '5-Language Code Tracer',
            desc: 'Switch seamlessly between TypeScript, Python, C++, Java, and Pseudocode with 1:1 aligned active-line highlights & live variables.',
          },
          {
            icon: Cpu,
            title: 'Multi-Renderer Engines',
            desc: 'Purpose-built 60 FPS stages for Recursion Trees, Array Bars, Monotonic Stacks, BSTs, BFS Graphs, and 1D DP Tables.',
          },
          {
            icon: FlaskConical,
            title: 'Custom Code & Input',
            desc: 'Pass custom arrays/parameters to built-in algorithms or run your own JS code + JSON input in an infinite-loop-safe Web Worker.',
          },
        ].map((pillar) => {
          const Icon = pillar.icon;
          return (
            <div
              key={pillar.title}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2"
            >
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--primary)]/12 text-[var(--primary)]">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="font-display text-xs font-bold">{pillar.title}</h3>
              </div>
              <p className="text-[11px] leading-relaxed text-[var(--muted-foreground)]">
                {pillar.desc}
              </p>
            </div>
          );
        })}
      </section>

      {/* 3. Concept-Wise Curriculum Grid (Step 1: Pick Concept) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold">
              1. Browse Concept-Wise (9 DSA Families)
            </h3>
            <p className="text-xs text-[var(--muted-foreground)]">
              Select any DSA concept family to inspect its topics and launch interactive step visualizations.
            </p>
          </div>
          {selectedCategory !== 'all' && (
            <Button variant="ghost" size="sm" onClick={() => onSelectCategory('all')}>
              Show All {DSA_CATALOG.length} Topics
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {DSA_CATEGORIES.map((cat) => {
            const Icon = CATEGORY_ICON[cat.id];
            const catTopics = DSA_CATALOG.filter((c) => c.category === cat.id);
            const catLive = catTopics.filter((c) => c.status === 'live').length;
            const isSelected = selectedCategory === cat.id;

            return (
              <button
                key={cat.id}
                type="button"
                data-concept-card={cat.id}
                onClick={() => handleSelectCategory(cat.id)}
                className={cn(
                  'text-left rounded-2xl border p-4 transition-all cursor-pointer flex flex-col justify-between gap-3',
                  isSelected
                    ? 'border-[var(--primary)] bg-[var(--primary)]/10 shadow-md'
                    : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]'
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] text-[var(--dsa-active)]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="font-display text-sm font-bold">{cat.label}</span>
                    </div>
                    <Badge variant={catLive > 0 ? 'returned' : 'muted'}>
                      {catLive}/{catTopics.length} Live
                    </Badge>
                  </div>

                  <p className="mt-2 text-xs text-[var(--muted-foreground)] leading-relaxed">
                    {cat.description}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1 pt-2 border-t border-[var(--border)]">
                  {catTopics.slice(0, 4).map((t) => (
                    <span
                      key={t.id}
                      className="rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--foreground)]/85"
                    >
                      {t.shortTitle}
                    </span>
                  ))}
                  {catTopics.length > 4 && (
                    <span className="text-[10px] text-[var(--muted-foreground)] px-1">
                      +{catTopics.length - 4} more
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Topic-Wise Directory (Step 2: Pick Topic & Visualize) */}
      <section ref={topicsSectionRef} className="space-y-3 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold flex items-center gap-2">
              <Compass className="h-4 w-4 text-[var(--primary)]" />
              {selectedCatMeta
                ? `2. Topics in ${selectedCatMeta.label}`
                : '2. All Topic-Wise Visualizers'}
            </h3>
            <p className="text-xs text-[var(--muted-foreground)]">
              {selectedCatMeta
                ? selectedCatMeta.description
                : 'Click any card to flip for intuition & applications, or click Visualize to open its interactive studio.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className={cn(
                'rounded-lg px-2.5 py-1 text-[11px] font-medium border cursor-pointer',
                selectedCategory === 'all'
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--muted-foreground)]'
              )}
            >
              All ({DSA_CATALOG.length})
            </button>
            {DSA_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectCategory(c.id)}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-[11px] font-medium border cursor-pointer',
                  selectedCategory === c.id
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                )}
              >
                {c.label.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleConcepts.map((concept) => (
            <TopicFlipCard
              key={concept.id}
              concept={concept}
              onLaunch={onSelectConcept}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
