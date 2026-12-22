import { redirect } from 'next/navigation';
import { AdminSidebarNav } from '@/components/admin/admin-sidebar-nav';
import { isInternalRole } from '@/features/auth/types/auth.types';
import { getServerSession } from '@/lib/bff/backend-client';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession();
  if (!session.authenticated || !session.user) {
    redirect('/entrar?next=/admin');
  }

  if (!isInternalRole(session.user.role)) {
    redirect('/conta?aviso=acesso_restrito');
  }

  return (
    <div className="min-h-screen bg-brand-areia lg:grid lg:grid-cols-[260px_1fr]">
      <AdminSidebarNav user={session.user} />
      <main className="p-5 sm:p-8">{children}</main>
    </div>
  );
}
