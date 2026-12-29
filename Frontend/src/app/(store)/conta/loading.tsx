import { Skeleton } from '@/components/ui/skeleton';

export default function ContaLoading() {
  return (
    <div
      className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6 lg:px-8"
      aria-busy="true"
      aria-label="carregando sua conta"
    >
      <div className="space-y-2">
        <Skeleton className="h-6 w-24 rounded-pill" />
        <Skeleton className="h-9 w-52" />
        <Skeleton className="h-4 w-64 max-w-full" />
      </div>

      <div className="flex gap-2">
        <Skeleton className="h-11 w-32 rounded-pill" />
        <Skeleton className="h-11 w-36 rounded-pill" />
      </div>

      <div className="space-y-4">
        {[0, 1].map((idx) => (
          <div
            key={idx}
            className="space-y-3 rounded-card border border-border-subtle bg-surface-white p-6"
          >
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-72 max-w-full" />
            <Skeleton className="h-11 w-40 rounded-pill" />
          </div>
        ))}
      </div>
    </div>
  );
}
