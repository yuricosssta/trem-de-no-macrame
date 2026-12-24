import { redirect } from 'next/navigation';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { AdminCatalogManager } from '@/components/admin/admin-catalog-manager';
import { hasPermission } from '@/features/auth/types/auth.types';
import {
  adminCatalogProductsQueryOptions,
  adminCatalogTaxonomyQueryOptions,
} from '@/features/catalog/queries/catalog.queries';
import {
  fetchAdminCatalogProductsServer,
  fetchAdminCatalogTaxonomyServer,
  getServerSession,
} from '@/lib/bff/backend-client';
import { getQueryClient } from '@/lib/query/get-query-client';

export const dynamic = 'force-dynamic';

export default async function AdminProdutosPage() {
  const session = await getServerSession();
  if (!session.authenticated || !session.user) {
    redirect('/entrar?next=/admin/produtos');
  }

  if (!hasPermission(session.user, 'catalog:read')) {
    redirect('/admin?aviso=sem_permissao');
  }

  const canWrite = hasPermission(session.user, 'catalog:write');
  const queryClient = getQueryClient();

  await Promise.all([
    queryClient.prefetchQuery(
      adminCatalogProductsQueryOptions(() =>
        fetchAdminCatalogProductsServer(),
      ),
    ),
    queryClient.prefetchQuery(
      adminCatalogTaxonomyQueryOptions(() =>
        fetchAdminCatalogTaxonomyServer(),
      ),
    ),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-1">
        <p className="font-handwriting text-base text-brand-terracota">
          {canWrite ? 'edição de vitrine e estoque inicial' : 'modo consulta'}
        </p>
        <h1 className="font-display text-3xl font-light lowercase text-brand-cafe">
          exposição, produtos & coleções
        </h1>
        <p className="text-sm text-brand-cafe-muted">
          cadastre peças únicas, variações de cor ou kits escalonados, envie
          fotos ao Cloudflare R2 e organize categorias e coleções.
        </p>
      </div>

      <HydrationBoundary state={dehydrate(queryClient)}>
        <AdminCatalogManager canWrite={canWrite} />
      </HydrationBoundary>
    </div>
  );
}
