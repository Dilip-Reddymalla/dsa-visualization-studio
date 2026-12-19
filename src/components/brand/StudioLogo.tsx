import { cn } from '@/lib/utils';

interface StudioLogoProps {
  className?: string;
  size?: number;
}

export function StudioLogo({ className, size = 34 }: StudioLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      <rect
        x="3"
        y="3"
        width="58"
        height="58"
        rx="15"
        fill="var(--surface-elevated)"
        stroke="var(--primary)"
        strokeOpacity="0.45"
        strokeWidth="2.2"
      />
      {/* Tree / Graph Edges */}
      <path
        d="M32 18 L19 37 M32 18 L45 37"
        stroke="var(--dsa-active)"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M19 37 Q32 47 45 37"
        stroke="var(--dsa-base)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="3.5 3.5"
      />
      {/* Array / Sort Bar Motif */}
      <rect x="23" y="47" width="4" height="6" rx="1.5" fill="var(--dsa-active)" fillOpacity="0.7" />
      <rect x="30" y="44.5" width="4" height="8.5" rx="1.5" fill="var(--dsa-memo)" fillOpacity="0.9" />
      <rect x="37" y="48" width="4" height="5" rx="1.5" fill="var(--dsa-base)" fillOpacity="0.8" />
      {/* Nodes */}
      <circle
        cx="32"
        cy="18"
        r="6"
        fill="var(--surface)"
        stroke="var(--dsa-active)"
        strokeWidth="2.8"
      />
      <circle cx="32" cy="18" r="2.2" fill="var(--dsa-active)" />
      <circle
        cx="19"
        cy="37"
        r="5"
        fill="var(--surface)"
        stroke="var(--dsa-memo)"
        strokeWidth="2.5"
      />
      <circle
        cx="45"
        cy="37"
        r="5"
        fill="var(--surface)"
        stroke="var(--dsa-base)"
        strokeWidth="2.5"
      />
    </svg>
  );
}
