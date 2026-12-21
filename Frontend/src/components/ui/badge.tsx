import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-pill px-3 py-1 text-xs font-medium lowercase tracking-wide transition-colors',
  {
    variants: {
      variant: {
        areia: 'bg-brand-areia text-brand-cafe border border-border-subtle',
        terracota: 'bg-brand-terracota text-surface-white',
        oliva: 'bg-brand-oliva/35 text-brand-cafe border border-brand-oliva',
        outline: 'border border-brand-cafe text-brand-cafe bg-transparent',
      },
    },
    defaultVariants: {
      variant: 'areia',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
