'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  LayoutDashboard,
  Loader2,
  LogOut,
  PackageCheck,
  UserCog,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { isInternalRole, type UserRole } from '@/features/auth/types/auth.types';
import { cn } from '@/lib/utils';

interface AccountNavProps {
  role: UserRole;
}

export function AccountNav({ role }: AccountNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [loggingOut, setLoggingOut] = useState(false);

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
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
      <nav aria-label="menu da conta" className="flex flex-wrap items-center gap-2">
        <Link
          href="/conta"
          aria-current={pathname === '/conta' ? 'page' : undefined}
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-pill px-4 text-sm font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            pathname === '/conta'
              ? 'bg-brand-terracota text-surface-white'
              : 'border border-border-subtle bg-surface-white text-brand-cafe hover:bg-surface-card',
          )}
        >
          <PackageCheck className="h-4 w-4" aria-hidden="true" />
          meus pedidos
        </Link>

        <Link
          href="/conta/dados"
          aria-current={pathname === '/conta/dados' ? 'page' : undefined}
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-pill px-4 text-sm font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            pathname === '/conta/dados'
              ? 'bg-brand-terracota text-surface-white'
              : 'border border-border-subtle bg-surface-white text-brand-cafe hover:bg-surface-card',
          )}
        >
          <UserCog className="h-4 w-4" aria-hidden="true" />
          meus dados
        </Link>

        {isInternalRole(role) && (
          <Link
            href="/admin"
            className="inline-flex min-h-11 items-center gap-2 rounded-pill border border-brand-oliva bg-brand-oliva/30 px-4 text-sm font-medium lowercase text-brand-cafe transition-colors hover:bg-brand-folha/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
            painel interno
          </Link>
        )}
      </nav>

      <Button
        variant="ghost"
        size="sm"
        onClick={handleLogout}
        disabled={loggingOut}
      >
        {loggingOut ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <LogOut className="h-4 w-4" aria-hidden="true" />
        )}
        {loggingOut ? 'saindo...' : 'sair'}
      </Button>
    </div>
  );
}
