import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-pill text-sm font-medium lowercase transition-colors cursor-pointer disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
  {
    variants: {
      variant: {
        default:
          'bg-brand-terracota text-surface-white hover:bg-brand-terracota-hover active:bg-brand-terracota-hover',
        outline:
          'border border-brand-cafe bg-transparent text-brand-cafe hover:bg-surface-card active:bg-surface-card',
        outlineAccent:
          'border border-brand-terracota bg-transparent text-brand-terracota hover:bg-brand-terracota hover:text-surface-white active:bg-brand-terracota-hover active:text-surface-white',
        secondary:
          'bg-brand-oliva/35 border border-brand-oliva text-brand-cafe hover:bg-brand-folha/45 active:bg-brand-folha/55',
        ghost:
          'text-brand-cafe hover:bg-surface-card active:bg-surface-card',
      },
      size: {
        default: 'min-h-11 px-6 py-2.5',
        sm: 'min-h-11 px-4 py-2 text-xs',
        lg: 'min-h-12 px-8 py-3 text-base',
        icon: 'h-11 w-11 shrink-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
