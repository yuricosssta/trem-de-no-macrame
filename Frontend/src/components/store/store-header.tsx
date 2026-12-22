'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { LayoutDashboard, LogIn, Menu, ShoppingBag, User } from 'lucide-react';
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
import { authSessionQueryOptions } from '@/features/auth/queries/auth.queries';
import { isInternalRole } from '@/features/auth/types/auth.types';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setBagOpen } from '@/store/slices/bag.slice';

const NAV_LINKS = [
  { href: '/?categoria=decoracao#vitrine', label: 'decoração', matchPath: '' },
  { href: '/?categoria=mesa-posta#vitrine', label: 'mesa posta', matchPath: '' },
  { href: '/?categoria=bolsas#vitrine', label: 'bolsas', matchPath: '' },
  { href: '/#colecao', label: 'coleções', matchPath: '' },
  { href: '/sobre', label: 'sobre nós', matchPath: '/sobre' },
];

export function StoreHeader() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dispatch = useAppDispatch();
  const bagItems = useAppSelector((state) => state.bag.items);
  const totalCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);

  const { data: session } = useQuery(authSessionQueryOptions());
  const user = session?.authenticated ? session.user : null;
  const userIsInternal = isInternalRole(user?.role);
  const firstName = user?.name?.split(' ')[0]?.toLowerCase() ?? 'conta';

  return (
    <header className="sticky top-0 z-40 border-b border-border-subtle bg-brand-areia/95 backdrop-blur-sm">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                aria-label="abrir menu de navegação"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="bg-brand-areia">
              <SheetHeader>
                <SheetTitle>navegação</SheetTitle>
                <SheetDescription>
                  peças feitas à mão por ambiente e uso.
                </SheetDescription>
              </SheetHeader>
              <nav
                aria-label="menu principal mobile"
                className="flex flex-col gap-1 p-6"
              >
                {NAV_LINKS.map((link) => {
                  const isActive =
                    link.matchPath.length > 0 && pathname === link.matchPath;
                  return (
                    <SheetClose asChild key={link.label}>
                      <Link
                        href={link.href}
                        aria-current={isActive ? 'page' : undefined}
                        className={cn(
                          'flex min-h-12 items-center rounded-media px-4 text-base font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          isActive
                            ? 'bg-surface-card text-brand-terracota'
                            : 'text-brand-cafe hover:bg-surface-card active:bg-surface-card',
                        )}
                      >
                        {link.label}
                      </Link>
                    </SheetClose>
                  );
                })}
                <div className="my-3 border-t border-border-subtle" />
                {user ? (
                  <>
                    <SheetClose asChild>
                      <Link
                        href="/conta"
                        aria-current={pathname.startsWith('/conta') ? 'page' : undefined}
                        className={cn(
                          'flex min-h-12 items-center gap-2 rounded-media px-4 text-base font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          pathname.startsWith('/conta')
                            ? 'bg-surface-card text-brand-terracota'
                            : 'text-brand-cafe hover:bg-surface-card active:bg-surface-card',
                        )}
                      >
                        <User className="h-4 w-4" aria-hidden="true" />
                        minha conta ({firstName})
                      </Link>
                    </SheetClose>
                    {userIsInternal && (
                      <SheetClose asChild>
                        <Link
                          href="/admin"
                          className="flex min-h-12 items-center gap-2 rounded-media px-4 text-base font-medium lowercase text-brand-cafe transition-colors hover:bg-surface-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                          painel interno
                        </Link>
                      </SheetClose>
                    )}
                  </>
                ) : (
                  <SheetClose asChild>
                    <Link
                      href="/entrar"
                      aria-current={pathname === '/entrar' ? 'page' : undefined}
                      className={cn(
                        'flex min-h-12 items-center gap-2 rounded-media px-4 text-base font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        pathname === '/entrar'
                          ? 'bg-surface-card text-brand-terracota'
                          : 'text-brand-cafe hover:bg-surface-card active:bg-surface-card',
                      )}
                    >
                      <LogIn className="h-4 w-4" aria-hidden="true" />
                      entrar
                    </Link>
                  </SheetClose>
                )}
              </nav>
            </SheetContent>
          </Sheet>

          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-media px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="trem de nó — página inicial"
          >
            <TremDeNoLogo variant="horizontal" aria-hidden="true" />
          </Link>
        </div>

        <nav
          aria-label="menu principal"
          className="hidden items-center gap-1 md:flex"
        >
          {NAV_LINKS.map((link) => {
            const isActive =
              link.matchPath.length > 0 && pathname === link.matchPath;
            return (
              <Link
                key={link.label}
                href={link.href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-pill px-4 text-sm font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isActive
                    ? 'bg-surface-card text-brand-terracota underline decoration-brand-terracota underline-offset-4'
                    : 'text-brand-cafe hover:bg-surface-card hover:text-brand-terracota active:bg-surface-card',
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {userIsInternal && (
            <Link
              href="/admin"
              className="hidden min-h-11 items-center gap-1.5 rounded-pill border border-brand-oliva bg-brand-oliva/30 px-3 text-xs font-medium lowercase text-brand-cafe transition-colors hover:bg-brand-folha/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:inline-flex"
            >
              <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
              painel
            </Link>
          )}

          {user ? (
            <Link
              href="/conta"
              aria-current={pathname.startsWith('/conta') ? 'page' : undefined}
              aria-label={`minha conta de ${user.name}`}
              className={cn(
                'hidden min-h-11 items-center gap-1.5 rounded-pill px-3 text-sm font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:inline-flex',
                pathname.startsWith('/conta')
                  ? 'bg-surface-card text-brand-terracota'
                  : 'text-brand-cafe hover:bg-surface-card hover:text-brand-terracota active:bg-surface-card',
              )}
            >
              <User className="h-4 w-4" aria-hidden="true" />
              <span>{firstName}</span>
            </Link>
          ) : (
            <Link
              href="/entrar"
              aria-current={pathname === '/entrar' ? 'page' : undefined}
              className={cn(
                'hidden min-h-11 items-center gap-1.5 rounded-pill px-3 text-sm font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:inline-flex',
                pathname === '/entrar'
                  ? 'bg-surface-card text-brand-terracota'
                  : 'text-brand-cafe hover:bg-surface-card hover:text-brand-terracota active:bg-surface-card',
              )}
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>entrar</span>
            </Link>
          )}

          <Button
            variant="ghost"
            size="icon"
            onClick={() => dispatch(setBagOpen(true))}
            aria-label={`abrir sacola com ${totalCount} ${totalCount === 1 ? 'item' : 'itens'}`}
            className="relative"
          >
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            {totalCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute -right-0.5 -top-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-pill bg-brand-terracota px-1 text-[11px] font-bold text-surface-white"
              >
                {totalCount}
              </span>
            )}
          </Button>
        </div>
      </div>
    </header>
  );
}
