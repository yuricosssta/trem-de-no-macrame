import { redirect } from 'next/navigation';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { AccountNav } from '@/components/account/account-nav';
import { ProfileForm } from '@/components/account/profile-form';
import { Badge } from '@/components/ui/badge';
import { userProfileQueryOptions } from '@/features/auth/queries/auth.queries';
import { ROLE_LABELS } from '@/features/auth/types/auth.types';
import {
  fetchMyProfileServer,
  getServerSession,
} from '@/lib/bff/backend-client';
import { getQueryClient } from '@/lib/query/get-query-client';

export const dynamic = 'force-dynamic';

export default async function ContaDadosPage() {
  const session = await getServerSession();
  if (!session.authenticated || !session.user) {
    redirect('/entrar?next=/conta/dados');
  }

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(
    userProfileQueryOptions(() => fetchMyProfileServer()),
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
      <div className="space-y-2">
        <Badge variant="oliva">{ROLE_LABELS[session.user.role]}</Badge>
        <h1 className="font-display text-3xl font-light lowercase text-brand-cafe">
          meus dados cadastrais
        </h1>
        <p className="text-sm text-brand-cafe-muted">
          mantenha seus dados de contato, entrega e acesso sempre atualizados.
        </p>
      </div>

      <AccountNav role={session.user.role} />

      <HydrationBoundary state={dehydrate(queryClient)}>
        <ProfileForm />
      </HydrationBoundary>
    </div>
  );
}
