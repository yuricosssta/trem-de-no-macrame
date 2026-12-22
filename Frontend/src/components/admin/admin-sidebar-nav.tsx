'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Boxes,
  FolderKanban,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  ReceiptText,
  ShoppingCart,
  Users,
  Wallet,
} from 'lucide-react';
import { TremDeNoLogo } from '@/components/brand/TremDeNoLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  hasPermission,
  ROLE_LABELS,
  type AuthUser,
  type Permission,
} from '@/features/auth/types/auth.types';
import { cn } from '@/lib/utils';

interface AdminNavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact: boolean;
  permission?: Permission;
}

const ADMIN_ITEMS: AdminNavItem[] = [
  { href: '/admin', label: 'visão geral', icon: LayoutDashboard, exact: true },
  {
    href: '/admin/produtos',
    label: 'exposição & produtos',
    icon: FolderKanban,
    exact: true,
    permission: 'catalog:read',
  },
  {
    href: '/admin/estoque',
    label: 'estoque',
    icon: Boxes,
    exact: true,
    permission: 'inventory:read',
  },
  {
    href: '/admin/pedidos?aba=nova-venda',
    label: 'vendas manuais',
    icon: ShoppingCart,
    exact: false,
    permission: 'orders:write',
  },
  {
    href: '/admin#financeiro',
    label: 'financeiro',
    icon: Wallet,
    exact: false,
    permission: 'finance:read',
  },
  {
    href: '/admin/pedidos',
    label: 'reservas Pix',
    icon: ReceiptText,
    exact: true,
    permission: 'orders:read',
  },
  {
    href: '/admin/usuarios',
    label: 'usuários internos',
    icon: Users,
    exact: true,
    permission: 'users:manage',
  },
];

function AdminLinksList({
  items,
  activeHref,
  onSelectHref,
  onNavigate,
}: {
  items: AdminNavItem[];
  activeHref: string;
  onSelectHref: (href: string) => void;
  onNavigate?: boolean;
}) {
  const pathname = usePathname();

  return (
    <nav aria-label="menu administrativo" className="flex flex-col gap-1">
      {items.map((item) => {
        const Icon = item.icon;
        const isHashItem = item.href.includes('#');
        const isCurrent = isHashItem
          ? activeHref === item.href
          : pathname === item.href &&
            (item.href !== '/admin' || activeHref === '/admin');

        const linkEl = (
          <Link
            key={item.label}
            href={item.href}
            aria-current={isCurrent ? 'page' : undefined}
            onClick={() => onSelectHref(item.href)}
            className={cn(
              'inline-flex min-h-11 items-center gap-2.5 rounded-media px-3 text-sm font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isCurrent
                ? 'bg-brand-areia text-brand-terracota'
                : 'text-brand-cafe hover:bg-surface-card hover:text-brand-terracota active:bg-surface-card',
            )}
          >
            <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            {item.label}
          </Link>
        );

        if (onNavigate) {
          return (
            <SheetClose asChild key={item.label}>
              {linkEl}
            </SheetClose>
          );
        }
        return linkEl;
      })}
    </nav>
  );
}

interface AdminSidebarNavProps {
  user: AuthUser;
}

export function AdminSidebarNav({ user }: AdminSidebarNavProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [activeHref, setActiveHref] = useState<string>('/admin');

  const visibleItems = ADMIN_ITEMS.filter(
    (item) => !item.permission || hasPermission(user, item.permission),
  );

  useEffect(() => {
    const syncHash = () => {
      const hash = window.location.hash;
      setActiveHref(hash ? `${window.location.pathname}${hash}` : window.location.pathname);
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      await queryClient.invalidateQueries({ queryKey: ['auth', 'session'] });
      queryClient.removeQueries({ queryKey: ['users', 'me', 'profile'] });
      queryClient.removeQueries({ queryKey: ['admin', 'users'] });
      router.push('/entrar?mensagem=sessao_encerrada');
      router.refresh();
    }
  }

  return (
    <>
      <div className="flex items-center justify-between border-b border-border-subtle bg-surface-white px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="abrir menu administrativo"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="bg-surface-white">
              <SheetHeader>
                <SheetTitle>painel interno</SheetTitle>
                <SheetDescription>
                  {user.name} · {ROLE_LABELS[user.role]}
                </SheetDescription>
              </SheetHeader>
              <div className="flex-1 p-5">
                <AdminLinksList
                  items={visibleItems}
                  activeHref={activeHref}
                  onSelectHref={setActiveHref}
                  onNavigate
                />
              </div>
              <div className="space-y-1 border-t border-border-subtle p-5">
                <SheetClose asChild>
                  <Link
                    href="/"
                    className="inline-flex min-h-11 w-full items-center gap-2 rounded-media px-3 text-sm font-medium lowercase text-brand-cafe-muted transition-colors hover:bg-surface-card hover:text-brand-cafe focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    voltar para a vitrine
                  </Link>
                </SheetClose>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="inline-flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-media px-3 text-sm font-medium lowercase text-brand-terracota transition-colors hover:bg-surface-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                >
                  {loggingOut ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                  )}
                  sair
                </button>
              </div>
            </SheetContent>
          </Sheet>
          <Link
            href="/admin"
            aria-label="trem de nó — visão geral do painel"
            className="inline-flex min-h-11 items-center rounded-media focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <TremDeNoLogo variant="horizontal" aria-hidden="true" />
          </Link>
        </div>
        <Badge variant="oliva">{ROLE_LABELS[user.role]}</Badge>
      </div>

      <aside className="hidden border-r border-border-subtle bg-surface-white p-5 lg:flex lg:flex-col">
        <div className="mb-6 space-y-3">
          <Link
            href="/admin"
            aria-label="trem de nó — visão geral do painel"
            className="inline-flex min-h-11 items-center rounded-media focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <TremDeNoLogo variant="horizontal" aria-hidden="true" />
          </Link>
          <div className="space-y-1.5 rounded-media border border-border-subtle bg-surface-card p-3">
            <p className="truncate text-sm font-medium text-brand-cafe">
              {user.name}
            </p>
            <p className="truncate text-xs text-brand-cafe-muted">
              {user.email}
            </p>
            <Badge variant="oliva">{ROLE_LABELS[user.role]}</Badge>
          </div>
        </div>

        <AdminLinksList
          items={visibleItems}
          activeHref={activeHref}
          onSelectHref={setActiveHref}
        />

        <div className="mt-auto space-y-1 border-t border-border-subtle pt-4">
          <Link
            href="/"
            className="inline-flex min-h-11 w-full items-center gap-2 rounded-media px-3 text-sm font-medium lowercase text-brand-cafe-muted transition-colors hover:bg-surface-card hover:text-brand-cafe focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            voltar para a vitrine
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-media px-3 text-sm font-medium lowercase text-brand-terracota transition-colors hover:bg-surface-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
          >
            {loggingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="h-4 w-4" aria-hidden="true" />
            )}
            sair
          </button>
        </div>
      </aside>
    </>
  );
}
