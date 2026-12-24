import Link from 'next/link';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import {
  AlertCircle,
  Boxes,
  FolderKanban,
  ReceiptText,
  Users,
  Wallet,
} from 'lucide-react';
import { AdminHealthPanel } from '@/components/admin/admin-health-panel';
import { Button } from '@/components/ui/button';
import {
  hasPermission,
  ROLE_LABELS,
  type Permission,
} from '@/features/auth/types/auth.types';
import { systemHealthQueryOptions } from '@/features/catalog/queries/catalog.queries';
import { fetchHealthServer, getServerSession } from '@/lib/bff/backend-client';
import { getQueryClient } from '@/lib/query/get-query-client';

export const dynamic = 'force-dynamic';

const MODULE_CARDS: Array<{
  id: string;
  title: string;
  description: string;
  permission: Permission;
}> = [
  {
    id: 'produtos',
    title: 'exposição & produtos',
    description:
      'gestão de peças únicas, variação simples de cor e kits com preço escalonado.',
    permission: 'catalog:read',
  },
  {
    id: 'estoque',
    title: 'controle de estoque',
    description:
      'reservas temporárias, baixa automática após pagamento confirmado e inativação segura.',
    permission: 'inventory:read',
  },
  {
    id: 'vendas',
    title: 'vendas manuais',
    description:
      'registro rápido de vendas presenciais e confirmação de comprovantes Pix.',
    permission: 'orders:write',
  },
  {
    id: 'financeiro',
    title: 'gestão financeira',
    description:
      'acompanhamento de receitas, custos estimados e margens por peça vendida.',
    permission: 'finance:read',
  },
  {
    id: 'pedidos',
    title: 'reservas Pix',
    description:
      'acompanhamento dos pedidos aguardando pagamento, retirada em Lafaiete/Congonhas ou envio.',
    permission: 'orders:read',
  },
];

interface AdminPageProps {
  searchParams: Promise<{ aviso?: string }>;
}

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const params = await searchParams;
  const session = await getServerSession();
  const user = session.user;

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(
    systemHealthQueryOptions(() => fetchHealthServer()),
  );

  const visibleCards = MODULE_CARDS.filter((card) =>
    hasPermission(user, card.permission),
  );
  const canManageUsers = hasPermission(user, 'users:manage');

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="font-handwriting text-base text-brand-terracota">
            gestão trem de nó
          </p>
          <h1 className="font-display text-3xl font-light lowercase text-brand-cafe">
            visão geral do painel
          </h1>
          <p className="text-sm text-brand-cafe-muted">
            {user
              ? `você está conectado como ${ROLE_LABELS[user.role]}. exibindo apenas os módulos liberados para sua função.`
              : 'acompanhe a operação da loja.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasPermission(user, 'catalog:read') && (
            <Button asChild variant="outline">
              <Link href="/admin/produtos">
                <FolderKanban className="h-4 w-4" aria-hidden="true" />
                catálogo
              </Link>
            </Button>
          )}
          {hasPermission(user, 'inventory:read') && (
            <Button asChild variant="outline">
              <Link href="/admin/estoque">
                <Boxes className="h-4 w-4" aria-hidden="true" />
                estoque
              </Link>
            </Button>
          )}
          {hasPermission(user, 'orders:read') && (
            <Button asChild variant="outline">
              <Link href="/admin/pedidos">
                <ReceiptText className="h-4 w-4" aria-hidden="true" />
                pedidos &amp; vendas
              </Link>
            </Button>
          )}
          {hasPermission(user, 'finance:read') && (
            <Button asChild variant="outline">
              <Link href="/admin/financeiro">
                <Wallet className="h-4 w-4" aria-hidden="true" />
                financeiro
              </Link>
            </Button>
          )}
          {canManageUsers && (
            <Button asChild>
              <Link href="/admin/usuarios">
                <Users className="h-4 w-4" aria-hidden="true" />
                usuários internos
              </Link>
            </Button>
          )}
        </div>
      </div>

      {params.aviso === 'sem_permissao' && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-media border border-brand-terracota bg-brand-terracota/10 p-4 text-sm text-brand-cafe"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
          <p>
            a gestão de usuários internos é exclusiva para contas com papel
            administrador(a).
          </p>
        </div>
      )}

      <HydrationBoundary state={dehydrate(queryClient)}>
        <AdminHealthPanel />
      </HydrationBoundary>

      <section className="grid gap-4 sm:grid-cols-2">
        {visibleCards.map((card) => (
          <article
            id={card.id}
            key={card.id}
            className="scroll-mt-24 space-y-2 rounded-card border border-border-subtle bg-surface-white p-6"
          >
            <h2 className="font-display text-xl font-normal lowercase text-brand-cafe">
              {card.title}
            </h2>
            <p className="text-sm leading-relaxed text-brand-cafe-muted">
              {card.description}
            </p>
          </article>
        ))}
      </section>
    </div>
  );
}
