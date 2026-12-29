import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { OrderReview } from '@/components/store/order-review';
import { userProfileQueryOptions } from '@/features/auth/queries/auth.queries';
import type { UserProfile } from '@/features/auth/types/auth.types';
import {
  BackendApiError,
  fetchMyProfileServer,
} from '@/lib/bff/backend-client';
import { getQueryClient } from '@/lib/query/get-query-client';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'revisar pedido | trem de nó',
  description:
    'confira seus itens, dados de entrega e pagamento via Pix antes de reservar suas peças.',
};

export default async function RevisaoPage() {
  let profile: UserProfile | null = null;
  let isUnauthorized = false;
  let loadError: string | null = null;

  try {
    profile = await fetchMyProfileServer();
  } catch (error) {
    if (error instanceof BackendApiError && error.status === 401) {
      isUnauthorized = true;
    } else {
      loadError =
        error instanceof Error
          ? error.message
          : 'não foi possível carregar seus dados agora.';
    }
  }

  if (isUnauthorized) {
    redirect('/entrar?next=/revisao');
  }

  const queryClient = getQueryClient();
  if (profile) {
    queryClient.setQueryData(userProfileQueryOptions().queryKey, profile);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-pill px-2 text-sm font-medium lowercase text-brand-cafe-muted transition-colors hover:bg-surface-card hover:text-brand-terracota active:bg-brand-areia focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          voltar para a vitrine
        </Link>
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-light lowercase text-brand-cafe sm:text-4xl">
            revisar pedido
          </h1>
          <p className="text-sm text-brand-cafe-muted">
            confira suas peças, escolha a entrega e revise seus dados antes de
            confirmar a reserva via Pix.
          </p>
        </div>
      </div>

      <HydrationBoundary state={dehydrate(queryClient)}>
        <OrderReview initialLoadError={loadError} />
      </HydrationBoundary>
    </div>
  );
}
