import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { AdminOrdersManager } from '@/components/admin/admin-orders-manager';
import { Skeleton } from '@/components/ui/skeleton';
import { hasPermission } from '@/features/auth/types/auth.types';
import { adminInventoryOverviewQueryOptions } from '@/features/inventory/queries/inventory.queries';
import { adminOrdersQueryOptions } from '@/features/orders/queries/order.queries';
import {
  fetchAdminInventoryOverviewServer,
  fetchAdminOrdersServer,
  getServerSession,
} from '@/lib/bff/backend-client';
import { getQueryClient } from '@/lib/query/get-query-client';

export const dynamic = 'force-dynamic';

export default async function AdminPedidosPage() {
  const session = await getServerSession();
  if (!session.authenticated || !session.user) {
    redirect('/entrar?next=/admin/pedidos');
  }

  if (!hasPermission(session.user, 'orders:read')) {
    redirect('/admin?aviso=sem_permissao');
  }

  const canWrite = hasPermission(session.user, 'orders:write');
  const queryClient = getQueryClient();

  await Promise.all([
    queryClient
      .prefetchQuery(
        adminOrdersQueryOptions('', () => fetchAdminOrdersServer(100)),
      )
      .catch(() => undefined),
    queryClient
      .prefetchQuery(
        adminInventoryOverviewQueryOptions(2, () =>
          fetchAdminInventoryOverviewServer(2),
        ),
      )
      .catch(() => undefined),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-1">
        <p className="font-handwriting text-base text-brand-terracota">
          {canWrite ? 'reservas Pix & vendas presenciais' : 'modo consulta'}
        </p>
        <h1 className="font-display text-3xl font-light lowercase text-brand-cafe">
          pedidos &amp; vendas manuais
        </h1>
        <p className="text-sm text-brand-cafe-muted">
          confirme comprovantes Pix, acompanhe prazos de reserva, registre
          vendas diretas e atualize etapas de entrega.
        </p>
      </div>

      <HydrationBoundary state={dehydrate(queryClient)}>
        <Suspense
          fallback={
            <div className="space-y-4">
              <Skeleton className="h-24 w-full rounded-card" />
              <Skeleton className="h-48 w-full rounded-card" />
            </div>
          }
        >
          <AdminOrdersManager canWrite={canWrite} />
        </Suspense>
      </HydrationBoundary>
    </div>
  );
}
