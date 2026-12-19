import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type ThemeId = 'manim-blackboard' | 'catppuccin-mocha' | 'tokyo-night' | 'swiss-paper';

export interface ThemeMeta {
  id: ThemeId;
  label: string;
  tagline: string;
  swatch: [string, string, string];
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'manim-blackboard',
    label: 'Manim Blackboard',
    tagline: '3Blue1Brown slate & crisp vector accents',
    swatch: ['#12151e', '#58c4dd', '#f0ac5f'],
  },
  {
    id: 'catppuccin-mocha',
    label: 'Catppuccin Mocha',
    tagline: 'Soft pastel hierarchy for long study',
    swatch: ['#181825', '#cba6f7', '#a6e3a1'],
  },
  {
    id: 'tokyo-night',
    label: 'Tokyo Night',
    tagline: 'Deep storm blues & vibrant cyan',
    swatch: ['#16161e', '#7dcfff', '#73daca'],
  },
  {
    id: 'swiss-paper',
    label: 'Swiss Paper',
    tagline: 'High-contrast daylight & projector mode',
    swatch: ['#f6f4ee', '#1d4ed8', '#15803d'],
  },
];

/**
 * Switches the active theme with a circular clip-path View Transition reveal
 * originating from the clicked trigger element (respecting reduced motion).
 */
export function applyThemeWithReveal(themeId: ThemeId, originEl?: HTMLElement | null) {
  const root = document.documentElement;
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { ready: Promise<void> };
  };

  if (!doc.startViewTransition || prefersReduced || !originEl) {
    root.setAttribute('data-theme', themeId);
    return;
  }

  const rect = originEl.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const transition = doc.startViewTransition(() => {
    root.setAttribute('data-theme', themeId);
  });

  transition.ready.then(() => {
    document.documentElement.animate(
      {
        clipPath: [
          `circle(0px at ${x}px ${y}px)`,
          `circle(${maxRadius}px at ${x}px ${y}px)`,
        ],
      },
      {
        duration: 420,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        pseudoElement: '::view-transition-new(root)',
      }
    );
  });
}
