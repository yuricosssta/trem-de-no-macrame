import { Suspense } from 'react';
import Link from 'next/link';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { ArrowRight, MapPin, Sparkles } from 'lucide-react';
import { TremDeNoLogo } from '@/components/brand/trem-de-no-logo';
import { ArtisanNote } from '@/components/store/artisan-note';
import { FeaturedShowcase } from '@/components/store/featured-showcase';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { featuredCatalogQueryOptions } from '@/features/catalog/queries/catalog.queries';
import { fetchFeaturedCatalogServer } from '@/lib/bff/backend-client';
import { getQueryClient } from '@/lib/query/get-query-client';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const queryClient = getQueryClient();
  // Core business & SEO: prefetch server-side compartilhando o mesmo queryOptions do Client Component.
  await queryClient.prefetchQuery(
    featuredCatalogQueryOptions(() => fetchFeaturedCatalogServer()),
  );

  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pb-8 pt-10 sm:px-6 sm:pt-14 lg:px-8">
        <div className="grid items-center gap-8 rounded-card bg-brand-oliva/35 p-6 sm:p-10 lg:grid-cols-12 lg:p-12">
          <div className="space-y-6 lg:col-span-7">
            <Badge variant="oliva">feito à mão · Minas → Bahia</Badge>
            <div className="space-y-3">
              <h1 className="font-editorial text-4xl font-extrabold leading-[1.08] tracking-tight lowercase text-brand-cafe sm:text-5xl lg:text-6xl">
                nós que trazem{' '}
                <span className="text-brand-terracota">calma</span> pra casa e
                pra mesa.
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-brand-cafe sm:text-lg">
                peças artesanais em barbante natural pensadas por uso e ambiente
                — decoração, mesa posta e bolsas feitas nó por nó.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <a href="#vitrine">
                  ver vitrine
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/sobre">conhecer nossa história</Link>
              </Button>
            </div>
          </div>

          <div
            id="colecao"
            className="flex scroll-mt-24 flex-col items-center justify-center gap-4 rounded-card bg-surface-card p-8 text-center lg:col-span-5"
          >
            <TremDeNoLogo variant="symbol" className="h-16 w-12" />
            <div className="space-y-1">
              <p className="font-display text-2xl font-light lowercase text-brand-cafe">
                coleção primeiros nós
              </p>
              <p className="text-sm text-brand-cafe-muted">
                peças em pronta entrega em tons terrosos, cru e verde hortelã.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <Badge variant="areia">peças únicas</Badge>
              <Badge variant="areia">kits escalonados</Badge>
            </div>
          </div>
        </div>
      </section>

      <section
        aria-label="informações de retirada e pagamento"
        className="mx-auto max-w-6xl px-4 py-4 sm:px-6 lg:px-8"
      >
        <div className="grid gap-4 rounded-card border border-border-subtle bg-surface-white p-5 sm:grid-cols-2 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-brand-areia text-brand-terracota">
              <MapPin className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-medium lowercase text-brand-cafe">
                retirada local e entrega regional
              </p>
              <p className="text-sm text-brand-cafe-muted">
                Conselheiro Lafaiete (MG) e Congonhas (MG).
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-brand-areia text-brand-terracota">
              <Sparkles
                className="h-5 w-5"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </span>
            <div>
              <p className="text-sm font-medium lowercase text-brand-cafe">
                reserva manual com pagamento via Pix
              </p>
              <p className="text-sm text-brand-cafe-muted">
                monte sua sacola e confirme os detalhes pelo WhatsApp.
              </p>
            </div>
          </div>
        </div>
      </section>

      <HydrationBoundary state={dehydrate(queryClient)}>
        <Suspense
          fallback={
            <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
              <div className="h-64 animate-pulse rounded-card bg-border-subtle/60" />
            </div>
          }
        >
          <FeaturedShowcase />
        </Suspense>
      </HydrationBoundary>

      <ArtisanNote />
    </>
  );
}
