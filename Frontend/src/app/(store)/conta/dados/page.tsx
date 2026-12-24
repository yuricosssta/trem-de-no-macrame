import { redirect } from 'next/navigation';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { AccountNav } from '@/components/account/account-nav';
import { ProfileForm } from '@/components/account/profile-form';
import { Badge } from '@/components/ui/badge';
import { userProfileQueryOptions } from '@/features/auth/queries/auth.queries';
import {
  ROLE_LABELS,
  type FulfillmentPreference,
} from '@/features/auth/types/auth.types';
import { sanitizeNextPath } from '@/lib/bff/auth-cookies';
import {
  fetchMyProfileServer,
  getServerSession,
} from '@/lib/bff/backend-client';
import { getQueryClient } from '@/lib/query/get-query-client';

export const dynamic = 'force-dynamic';

const VALID_FULFILLMENTS = new Set<FulfillmentPreference>([
  'pickup_lafaiete',
  'pickup_congonhas',
  'shipping',
]);

interface ContaDadosPageProps {
  searchParams: Promise<{
    onboarding?: string;
    motivo?: string;
    entrega?: string;
    next?: string;
  }>;
}

export default async function ContaDadosPage({
  searchParams,
}: ContaDadosPageProps) {
  const session = await getServerSession();
  if (!session.authenticated || !session.user) {
    redirect('/entrar?next=/conta/dados');
  }

  const params = await searchParams;
  const onboarding = params.onboarding === '1';
  const fromCheckout = params.motivo === 'reserva';
  const initialFulfillment =
    params.entrega &&
    VALID_FULFILLMENTS.has(params.entrega as FulfillmentPreference)
      ? (params.entrega as FulfillmentPreference)
      : undefined;
  const nextPath = params.next ? sanitizeNextPath(params.next, '') : '';

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(
    userProfileQueryOptions(() => fetchMyProfileServer()),
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
      <div className="space-y-2">
        <Badge variant="oliva">{ROLE_LABELS[session.user.role]}</Badge>
        <h1 className="font-display text-3xl font-light lowercase text-brand-cafe">
          {onboarding
            ? 'complete seu cadastro'
            : fromCheckout
              ? 'complete seus dados para reservar'
              : 'meus dados cadastrais'}
        </h1>
        <p className="text-sm text-brand-cafe-muted">
          {onboarding
            ? 'seja bem-vinda(o)! faltam só alguns dados para facilitar suas reservas e entregas.'
            : fromCheckout
              ? 'preencha os campos pendentes abaixo e voltamos direto para a sua sacola.'
              : 'mantenha seus dados de contato, entrega e acesso sempre atualizados.'}
        </p>
      </div>

      <AccountNav role={session.user.role} />

      <HydrationBoundary state={dehydrate(queryClient)}>
        <ProfileForm
          onboarding={onboarding}
          fromCheckout={fromCheckout}
          initialFulfillment={initialFulfillment}
          nextPath={nextPath || undefined}
        />
      </HydrationBoundary>
    </div>
  );
}
