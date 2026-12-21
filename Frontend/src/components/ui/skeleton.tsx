import { cn } from '@/lib/utils';

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('animate-pulse rounded-media bg-border-subtle/70', className)}
      {...props}
    />
  );
}

export { Skeleton };
