import Link from 'next/link';
import { redirect } from 'next/navigation';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { AlertCircle, UserCog } from 'lucide-react';
import { AccountNav } from '@/components/account/account-nav';
import { MyOrdersList } from '@/components/account/my-orders-list';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ROLE_LABELS } from '@/features/auth/types/auth.types';
import { myOrdersQueryOptions } from '@/features/orders/queries/order.queries';
import {
  fetchMyOrdersServer,
  getServerSession,
} from '@/lib/bff/backend-client';
import { getQueryClient } from '@/lib/query/get-query-client';

export const dynamic = 'force-dynamic';

interface ContaPageProps {
  searchParams: Promise<{ aviso?: string }>;
}

export default async function ContaPage({ searchParams }: ContaPageProps) {
  const session = await getServerSession();
  if (!session.authenticated || !session.user) {
    redirect('/entrar?next=/conta');
  }

  const params = await searchParams;
  const user = session.user;
  const queryClient = getQueryClient();

  try {
    await queryClient.prefetchQuery(
      myOrdersQueryOptions(() => fetchMyOrdersServer()),
    );
  } catch {
    // MyOrdersList exibirá mensagem amigável de erro
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
      <div className="space-y-2">
        <Badge variant="oliva">{ROLE_LABELS[user.role]}</Badge>
        <h1 className="font-display text-3xl font-light lowercase text-brand-cafe">
          olá, {user.name.split(' ')[0]}
        </h1>
        <p className="text-sm text-brand-cafe-muted">{user.email}</p>
      </div>

      <AccountNav role={user.role} />

      {params.aviso === 'acesso_restrito' && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-media border border-brand-terracota bg-brand-terracota/10 p-4 text-sm text-brand-cafe"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
          <p>
            o painel administrativo é exclusivo para a equipe interna da trem de
            nó.
          </p>
        </div>
      )}

      {user.role === 'CUSTOMER' &&
        user.profileCompletion &&
        !user.profileCompletion.hasBasicInfo && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-border-subtle bg-surface-card p-5"
          >
            <div className="space-y-1">
              <p className="text-sm font-medium lowercase text-brand-cafe">
                adicione seu WhatsApp para agilizar suas reservas
              </p>
              <p className="text-xs leading-relaxed text-brand-cafe-muted">
                com seu cadastro completo, você revisa e reserva peças com ainda
                mais agilidade. seus dados ficam protegidos com criptografia.
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/conta/dados?onboarding=1&next=/conta">
                <UserCog className="h-4 w-4" aria-hidden="true" />
                completar dados
              </Link>
            </Button>
          </div>
        )}

      <HydrationBoundary state={dehydrate(queryClient)}>
        <MyOrdersList />
      </HydrationBoundary>
    </div>
  );
}
