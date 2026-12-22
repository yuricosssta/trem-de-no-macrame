import { redirect } from 'next/navigation';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { AdminUsersManager } from '@/components/admin/admin-users-manager';
import { adminUsersQueryOptions } from '@/features/auth/queries/auth.queries';
import {
  fetchAdminUsersServer,
  getServerSession,
} from '@/lib/bff/backend-client';
import { getQueryClient } from '@/lib/query/get-query-client';

export const dynamic = 'force-dynamic';

export default async function AdminUsuariosPage() {
  const session = await getServerSession();
  if (!session.authenticated || !session.user) {
    redirect('/entrar?next=/admin/usuarios');
  }

  if (session.user.role !== 'ADMIN') {
    redirect('/admin?aviso=sem_permissao');
  }

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(
    adminUsersQueryOptions(() => fetchAdminUsersServer()),
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-1">
        <p className="font-handwriting text-base text-brand-terracota">
          acesso exclusivo administrador(a)
        </p>
        <h1 className="font-display text-3xl font-light lowercase text-brand-cafe">
          usuários internos & permissões
        </h1>
        <p className="text-sm text-brand-cafe-muted">
          cadastre novos membros da equipe, defina funções RBAC e gerencie
          ativação ou revogação imediata de sessões.
        </p>
      </div>

      <HydrationBoundary state={dehydrate(queryClient)}>
        <AdminUsersManager currentUserId={session.user.id} />
      </HydrationBoundary>
    </div>
  );
}
