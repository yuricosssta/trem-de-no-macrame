import { AdminSidebarNav } from '@/components/admin/admin-sidebar-nav';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-brand-areia lg:grid lg:grid-cols-[260px_1fr]">
      <AdminSidebarNav />
      <main className="p-5 sm:p-8">{children}</main>
    </div>
  );
}
