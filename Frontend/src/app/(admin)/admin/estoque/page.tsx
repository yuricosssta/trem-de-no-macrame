import { redirect } from 'next/navigation';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { AdminInventoryManager } from '@/components/admin/admin-inventory-manager';
import { hasPermission } from '@/features/auth/types/auth.types';
import {
  adminInventoryMovementsQueryOptions,
  adminInventoryOverviewQueryOptions,
} from '@/features/inventory/queries/inventory.queries';
import {
  fetchAdminInventoryMovementsServer,
  fetchAdminInventoryOverviewServer,
  getServerSession,
} from '@/lib/bff/backend-client';
import { getQueryClient } from '@/lib/query/get-query-client';

export const dynamic = 'force-dynamic';

export default async function AdminEstoquePage() {
  const session = await getServerSession();
  if (!session.authenticated || !session.user) {
    redirect('/entrar?next=/admin/estoque');
  }

  if (!hasPermission(session.user, 'inventory:read')) {
    redirect('/admin?aviso=sem_permissao');
  }

  const canWrite = hasPermission(session.user, 'inventory:write');
  const queryClient = getQueryClient();

  await Promise.all([
    queryClient.prefetchQuery(
      adminInventoryOverviewQueryOptions(2, () =>
        fetchAdminInventoryOverviewServer(2),
      ),
    ),
    queryClient.prefetchQuery(
      adminInventoryMovementsQueryOptions('', () =>
        fetchAdminInventoryMovementsServer(80),
      ),
    ),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-1">
        <p className="font-handwriting text-base text-brand-terracota">
          {canWrite ? 'controle & trilha imutável' : 'modo consulta'}
        </p>
        <h1 className="font-display text-3xl font-light lowercase text-brand-cafe">
          estoque &amp; movimentações
        </h1>
        <p className="text-sm text-brand-cafe-muted">
          acompanhe saldo disponível, reservas, alertas de ruptura e registre
          entradas, saídas ou ajustes auditáveis por SKU.
        </p>
      </div>

      <HydrationBoundary state={dehydrate(queryClient)}>
        <AdminInventoryManager canWrite={canWrite} />
      </HydrationBoundary>
    </div>
  );
}
