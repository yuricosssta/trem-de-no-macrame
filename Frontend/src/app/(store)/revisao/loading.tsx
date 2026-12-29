import { Skeleton } from '@/components/ui/skeleton';

export default function RevisaoLoading() {
  return (
    <div
      className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8"
      aria-busy="true"
      aria-label="carregando revisão do pedido"
    >
      <div className="space-y-3">
        <Skeleton className="h-11 w-44 rounded-pill" />
        <div className="space-y-2">
          <Skeleton className="h-9 w-56" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <div className="space-y-4 rounded-card border border-border-subtle bg-surface-white p-6">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-24 w-full rounded-media" />
            <Skeleton className="h-24 w-full rounded-media" />
          </div>
          <div className="space-y-3 rounded-card border border-border-subtle bg-surface-white p-6">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-14 w-full rounded-media" />
            <Skeleton className="h-14 w-full rounded-media" />
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="space-y-4 rounded-card border border-border-subtle bg-surface-card p-6">
            <Skeleton className="h-6 w-44" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-12 w-full rounded-pill" />
          </div>
        </div>
      </div>
    </div>
  );
}
