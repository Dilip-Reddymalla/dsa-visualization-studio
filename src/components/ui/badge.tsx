import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium font-mono transition-colors',
  {
    variants: {
      variant: {
        default: 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--foreground)]',
        active: 'border-[var(--dsa-active)]/40 bg-[var(--dsa-active)]/15 text-[var(--dsa-active)]',
        base: 'border-[var(--dsa-base)]/40 bg-[var(--dsa-base)]/15 text-[var(--dsa-base)]',
        memo: 'border-[var(--dsa-memo)]/40 bg-[var(--dsa-memo)]/15 text-[var(--dsa-memo)]',
        returned: 'border-[var(--dsa-returned)]/40 bg-[var(--dsa-returned)]/15 text-[var(--dsa-returned)]',
        pruned: 'border-[var(--dsa-pruned)]/40 bg-[var(--dsa-pruned)]/15 text-[var(--dsa-pruned)]',
        muted: 'border-[var(--border)] bg-transparent text-[var(--muted-foreground)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
