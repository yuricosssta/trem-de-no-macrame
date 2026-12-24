import { redirect } from 'next/navigation';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { AdminFinanceManager } from '@/components/admin/admin-finance-manager';
import { hasPermission } from '@/features/auth/types/auth.types';
import { adminFinanceOverviewQueryOptions } from '@/features/finance/queries/finance.queries';
import {
  fetchAdminFinanceOverviewServer,
  getServerSession,
} from '@/lib/bff/backend-client';
import { getQueryClient } from '@/lib/query/get-query-client';

export const dynamic = 'force-dynamic';

export default async function AdminFinanceiroPage() {
  const session = await getServerSession();
  if (!session.authenticated || !session.user) {
    redirect('/entrar?next=/admin/financeiro');
  }

  if (!hasPermission(session.user, 'finance:read')) {
    redirect('/admin?aviso=sem_permissao');
  }

  const canWrite = hasPermission(session.user, 'finance:write');
  const queryClient = getQueryClient();

  await queryClient
    .prefetchQuery(
      adminFinanceOverviewQueryOptions({}, () =>
        fetchAdminFinanceOverviewServer(),
      ),
    )
    .catch(() => undefined);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-1">
        <p className="font-handwriting text-base text-brand-terracota">
          {canWrite ? 'dre simplificada & fluxo de caixa' : 'modo consulta'}
        </p>
        <h1 className="font-display text-3xl font-light lowercase text-brand-cafe">
          gestão financeira
        </h1>
        <p className="text-sm text-brand-cafe-muted">
          acompanhe receitas de pedidos pagos automaticamente, lance custos e
          despesas operacionais e visualize a margem líquida real.
        </p>
      </div>

      <HydrationBoundary state={dehydrate(queryClient)}>
        <AdminFinanceManager canWrite={canWrite} />
      </HydrationBoundary>
    </div>
  );
}
