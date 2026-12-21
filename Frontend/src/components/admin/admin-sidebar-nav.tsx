'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowLeft,
  Boxes,
  FolderKanban,
  LayoutDashboard,
  Menu,
  ReceiptText,
  ShoppingCart,
  Wallet,
} from 'lucide-react';
import { TremDeNoLogo } from '@/components/brand/TremDeNoLogo';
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
import { cn } from '@/lib/utils';

const ADMIN_ITEMS = [
  { href: '/admin', label: 'visão geral', icon: LayoutDashboard, exact: true },
  { href: '/admin#produtos', label: 'exposição & produtos', icon: FolderKanban, exact: false },
  { href: '/admin#estoque', label: 'estoque', icon: Boxes, exact: false },
  { href: '/admin#vendas', label: 'vendas manuais', icon: ShoppingCart, exact: false },
  { href: '/admin#financeiro', label: 'financeiro', icon: Wallet, exact: false },
  { href: '/admin#pedidos', label: 'reservas Pix', icon: ReceiptText, exact: false },
];

function AdminLinksList({
  activeHref,
  onSelectHref,
  onNavigate,
}: {
  activeHref: string;
  onSelectHref: (href: string) => void;
  onNavigate?: boolean;
}) {
  const pathname = usePathname();

  return (
    <nav aria-label="menu administrativo" className="flex flex-col gap-1">
      {ADMIN_ITEMS.map((item) => {
        const Icon = item.icon;
        const isCurrent = item.exact
          ? pathname === '/admin' && activeHref === '/admin'
          : activeHref === item.href;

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

export function AdminSidebarNav() {
  const [open, setOpen] = useState(false);
  const [activeHref, setActiveHref] = useState<string>('/admin');

  useEffect(() => {
    const syncHash = () => {
      const hash = window.location.hash;
      setActiveHref(hash ? `/admin${hash}` : '/admin');
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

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
                  gestão de catálogo, estoque, reservas e financeiro.
                </SheetDescription>
              </SheetHeader>
              <div className="flex-1 p-5">
                <AdminLinksList
                  activeHref={activeHref}
                  onSelectHref={setActiveHref}
                  onNavigate
                />
              </div>
              <div className="border-t border-border-subtle p-5">
                <SheetClose asChild>
                  <Link
                    href="/"
                    className="inline-flex min-h-11 w-full items-center gap-2 rounded-media px-3 text-sm font-medium lowercase text-brand-cafe-muted transition-colors hover:bg-surface-card hover:text-brand-cafe focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    voltar para a vitrine
                  </Link>
                </SheetClose>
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
        <span className="text-xs font-medium lowercase text-brand-cafe-muted">
          painel
        </span>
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
          <p className="text-xs font-medium lowercase text-brand-cafe-muted">
            painel interno · gestão da loja
          </p>
        </div>

        <AdminLinksList
          activeHref={activeHref}
          onSelectHref={setActiveHref}
        />

        <div className="mt-auto border-t border-border-subtle pt-4">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-media px-3 text-sm font-medium lowercase text-brand-cafe-muted transition-colors hover:bg-surface-card hover:text-brand-cafe focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            voltar para a vitrine
          </Link>
        </div>
      </aside>
    </>
  );
}
