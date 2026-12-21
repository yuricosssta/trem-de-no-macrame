import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { AdminHealthPanel } from '@/components/admin/admin-health-panel';
import { systemHealthQueryOptions } from '@/features/catalog/queries/catalog.queries';
import { fetchHealthServer } from '@/lib/bff/backend-client';
import { getQueryClient } from '@/lib/query/get-query-client';

export const dynamic = 'force-dynamic';

const MODULE_CARDS = [
  {
    id: 'produtos',
    title: 'exposição & produtos',
    description:
      'gestão de peças únicas, variação simples de cor e kits com preço escalonado.',
  },
  {
    id: 'estoque',
    title: 'controle de estoque',
    description:
      'reservas temporárias, baixa automática após pagamento confirmado e inativação segura.',
  },
  {
    id: 'vendas',
    title: 'vendas manuais',
    description:
      'registro rápido de vendas presenciais e confirmação de comprovantes Pix.',
  },
  {
    id: 'financeiro',
    title: 'gestão financeira',
    description:
      'acompanhamento de receitas, custos estimados e margens por peça vendida.',
  },
  {
    id: 'pedidos',
    title: 'reservas Pix',
    description:
      'acompanhamento dos pedidos aguardando pagamento, retirada em Lafaiete/Congonhas ou envio.',
  },
];

export default async function AdminPage() {
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(
    systemHealthQueryOptions(() => fetchHealthServer()),
  );

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="space-y-1">
        <p className="font-handwriting text-base text-brand-terracota">
          gestão trem de nó
        </p>
        <h1 className="font-display text-3xl font-light lowercase text-brand-cafe">
          visão geral do painel
        </h1>
        <p className="text-sm text-brand-cafe-muted">
          acompanhe a operação da loja e os módulos de catálogo, estoque,
          reservas Pix e financeiro.
        </p>
      </div>

      <HydrationBoundary state={dehydrate(queryClient)}>
        <AdminHealthPanel />
      </HydrationBoundary>

      <section className="grid gap-4 sm:grid-cols-2">
        {MODULE_CARDS.map((card) => (
          <article
            id={card.id}
            key={card.id}
            className="scroll-mt-24 space-y-2 rounded-card border border-border-subtle bg-surface-white p-6 sm:last:col-span-2"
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
