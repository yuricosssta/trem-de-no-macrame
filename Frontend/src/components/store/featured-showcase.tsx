'use client';

import { useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { ProductCard } from '@/components/store/product-card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { featuredCatalogQueryOptions } from '@/features/catalog/queries/catalog.queries';
import { cn } from '@/lib/utils';
import { useAppDispatch } from '@/store/hooks';
import { setBagOpen } from '@/store/slices/bag.slice';

export function FeaturedShowcase() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const categoriaParam = searchParams.get('categoria');
  const shouldOpenBag = searchParams.get('sacola') === '1';

  useEffect(() => {
    if (!shouldOpenBag) {
      return;
    }
    dispatch(setBagOpen(true));
    const params = new URLSearchParams(searchParams.toString());
    params.delete('sacola');
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [dispatch, pathname, router, searchParams, shouldOpenBag]);

  const { data, isLoading, isError, isFetching, refetch } = useQuery(
    featuredCatalogQueryOptions(),
  );

  const filterOptions: Array<{ slug: string; label: string }> = [
    { slug: 'todos', label: 'todos' },
    ...(data?.categories ?? []).map((category) => ({
      slug: category.slug,
      label: category.label,
    })),
  ];

  const validSlugs = new Set(filterOptions.map((option) => option.slug));
  const selectedCategory =
    categoriaParam && validSlugs.has(categoriaParam) ? categoriaParam : 'todos';

  function handleCategoryChange(next: string) {
    const nextUrl =
      next === 'todos' ? pathname : `${pathname}?categoria=${encodeURIComponent(next)}`;
    router.replace(nextUrl, { scroll: false });
  }

  const visibleItems =
    data?.items.filter((item) =>
      selectedCategory === 'todos'
        ? true
        : item.categorySlug === selectedCategory,
    ) ?? [];

  return (
    <section
      id="vitrine"
      aria-labelledby="vitrine-title"
      className="mx-auto max-w-6xl scroll-mt-24 px-4 py-14 sm:px-6 lg:px-8"
    >
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="font-handwriting text-base text-brand-terracota">
            coleção primeiros nós
          </p>
          <h2
            id="vitrine-title"
            className="font-display text-3xl font-light lowercase text-brand-cafe sm:text-4xl"
          >
            peças em destaque
          </h2>
        </div>

        <div
          role="group"
          aria-label="filtrar por ambiente"
          className="flex flex-wrap items-center gap-2"
        >
          {filterOptions.map((option) => {
            const active = selectedCategory === option.slug;
            return (
              <button
                key={option.slug}
                type="button"
                onClick={() => handleCategoryChange(option.slug)}
                aria-pressed={active}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-pill border px-4 text-sm font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'border-brand-cafe bg-brand-cafe text-surface-white active:bg-brand-cafe'
                    : 'border-border-subtle bg-surface-white text-brand-cafe hover:border-brand-cafe active:bg-surface-card',
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((slot) => (
            <div
              key={slot}
              className="space-y-4 rounded-card border border-border-subtle bg-surface-white p-4"
            >
              <Skeleton className="aspect-[4/5] w-full" />
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-11 w-full rounded-pill" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="space-y-3 rounded-card border border-border-subtle bg-surface-white p-8 text-center">
          <p className="font-display text-xl lowercase text-brand-cafe">
            não conseguimos carregar a vitrine agora
          </p>
          <p className="text-sm text-brand-cafe-muted">
            verifique sua conexão e tente novamente em instantes.
          </p>
          <Button
            type="button"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            <RefreshCw
              className={cn('h-4 w-4', isFetching && 'animate-spin')}
              aria-hidden="true"
            />
            {isFetching ? 'tentando...' : 'tentar novamente'}
          </Button>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="space-y-3 rounded-card border border-border-subtle bg-surface-white p-8 text-center">
          <p className="font-display text-xl lowercase text-brand-cafe">
            nenhuma peça nessa categoria ainda
          </p>
          <p className="text-sm text-brand-cafe-muted">
            selecione &ldquo;todos&rdquo; para ver as peças em pronta entrega.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleCategoryChange('todos')}
          >
            ver todas as peças
          </Button>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </section>
  );
}
