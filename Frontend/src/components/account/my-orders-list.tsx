'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageCircle,
  PackageCheck,
  UserCog,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { myOrdersQueryOptions } from '@/features/orders/queries/order.queries';
import {
  FULFILLMENT_LABELS,
  ORDER_STATUS_LABELS,
  type Order,
} from '@/features/orders/types/order.types';
import { formatCurrencyBRL, formatZipBR } from '@/lib/utils';
import { buildWhatsappUrl } from '@/lib/whatsapp';

function formatDateTimePt(iso?: string): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function MyOrdersList() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery(myOrdersQueryOptions());
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const orders = data?.items ?? [];

  async function handleCancelOrder(order: Order) {
    setFeedback(null);
    setBusyId(order.id);
    try {
      const response = await fetch(`/api/orders/me/${order.id}/cancel`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Cancelado pelo cliente na área da conta' }),
      });
      const body = (await response.json()) as { message?: string };
      if (!response.ok) {
        setFeedback({
          type: 'error',
          text: body.message ?? 'não foi possível cancelar esta reserva.',
        });
        return;
      }

      setConfirmCancelId(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['orders', 'me'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog', 'featured'] }),
      ]);
      setFeedback({
        type: 'success',
        text: `reserva ${order.code} cancelada e peças devolvidas à vitrine.`,
      });
    } finally {
      setBusyId(null);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[0, 1].map((idx) => (
          <div
            key={idx}
            className="space-y-3 rounded-card border border-border-subtle bg-surface-white p-6"
          >
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-72 max-w-full" />
            <Skeleton className="h-11 w-40 rounded-pill" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={
            feedback.type === 'error'
              ? 'flex items-start gap-2.5 rounded-media border border-brand-terracota bg-brand-terracota/10 p-4 text-sm text-brand-cafe'
              : 'flex items-start gap-2.5 rounded-media border border-brand-oliva bg-brand-oliva/25 p-4 text-sm text-brand-cafe'
          }
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-cafe" aria-hidden="true" />
          )}
          <p>{feedback.text}</p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-card border border-brand-terracota bg-brand-terracota/10 p-6 text-sm text-brand-cafe"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
          <p>
            {error instanceof Error
              ? error.message
              : 'não foi possível carregar seus pedidos agora.'}
          </p>
        </div>
      )}

      {!error && orders.length === 0 ? (
        <div className="space-y-6 rounded-card border border-border-subtle bg-surface-white p-8">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-light lowercase text-brand-cafe">
                meus pedidos
              </h2>
              <p className="text-sm leading-relaxed text-brand-cafe-muted">
                você ainda não tem reservas registradas nesta conta. escolha
                suas peças na vitrine para reservar via Pix.
              </p>
            </div>
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-pill bg-surface-card text-brand-terracota">
              <PackageCheck
                className="h-6 w-6"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </span>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/#vitrine">explorar a vitrine</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/conta/dados">
                <UserCog className="h-4 w-4" aria-hidden="true" />
                atualizar meus dados
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const whatsappUrl = buildWhatsappUrl(
              `olá, trem de nó! sobre meu pedido ${order.code} (${formatCurrencyBRL(order.totalAmount)}):`,
            );
            const isBusy = busyId === order.id;

            return (
              <article
                key={order.id}
                className="space-y-4 rounded-card border border-border-subtle bg-surface-white p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-xl font-bold text-brand-cafe">
                        {order.code}
                      </h2>
                      <Badge
                        variant={
                          order.status === 'cancelled'
                            ? 'outline'
                            : order.status === 'awaiting_payment'
                              ? 'terracota'
                              : 'oliva'
                        }
                      >
                        {ORDER_STATUS_LABELS[order.status]}
                      </Badge>
                    </div>
                    <p className="text-xs text-brand-cafe-muted">
                      {formatDateTimePt(order.createdAt)} ·{' '}
                      {FULFILLMENT_LABELS[order.fulfillmentMethod]}
                    </p>
                  </div>
                  <p className="font-display text-xl font-bold text-brand-cafe">
                    {formatCurrencyBRL(order.totalAmount)}
                  </p>
                </div>

                <ul className="space-y-1.5 rounded-media border border-border-subtle bg-surface-card p-4 text-sm text-brand-cafe">
                  {order.items.map((item) => (
                    <li
                      key={`${order.id}-${item.variantSku}`}
                      className="flex flex-wrap items-center justify-between gap-2"
                    >
                      <span className="lowercase">
                        {item.quantity}x {item.name} ({item.colorLabel}
                        {item.kitSize ? `, kit ${item.kitSize}` : ''})
                      </span>
                      <span className="font-medium">
                        {formatCurrencyBRL(item.lineTotal)}
                      </span>
                    </li>
                  ))}
                </ul>

                {order.shippingAddress && (
                  <p className="text-xs leading-relaxed text-brand-cafe-muted">
                    entrega em:{' '}
                    <span className="text-brand-cafe">
                      {order.shippingAddress.street},{' '}
                      {order.shippingAddress.number}
                      {order.shippingAddress.complement
                        ? ` (${order.shippingAddress.complement})`
                        : ''}{' '}
                      · {order.shippingAddress.neighborhood} —{' '}
                      {order.shippingAddress.city}/
                      {order.shippingAddress.state} · CEP{' '}
                      {formatZipBR(order.shippingAddress.zipCode)}
                    </span>
                  </p>
                )}

                {order.status === 'awaiting_payment' && order.reservedUntil && (
                  <p className="text-xs text-brand-terracota">
                    reserva válida até {formatDateTimePt(order.reservedUntil)}.
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {whatsappUrl && (
                    <Button asChild size="sm" variant={order.status === 'awaiting_payment' ? 'default' : 'outline'}>
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle className="h-4 w-4" aria-hidden="true" />
                        {order.status === 'awaiting_payment'
                          ? 'enviar comprovante Pix'
                          : 'falar no WhatsApp'}
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </Button>
                  )}

                  {order.status === 'awaiting_payment' &&
                    (confirmCancelId === order.id ? (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="outlineAccent"
                          disabled={isBusy}
                          onClick={() => void handleCancelOrder(order)}
                        >
                          {isBusy && (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          )}
                          confirmar cancelamento
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setConfirmCancelId(null)}
                        >
                          voltar
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setConfirmCancelId(order.id)}
                      >
                        cancelar reserva
                      </Button>
                    ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
