'use client';

import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  Plus,
  ReceiptText,
  Search,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { adminInventoryOverviewQueryOptions } from '@/features/inventory/queries/inventory.queries';
import { adminOrdersQueryOptions } from '@/features/orders/queries/order.queries';
import {
  FULFILLMENT_LABELS,
  ORDER_STATUS_LABELS,
  type AdminOrder,
  type FulfillmentMethod,
  type OrderStatus,
} from '@/features/orders/types/order.types';
import {
  cn,
  formatCpfBR,
  formatCurrencyBRL,
  formatPhoneBR,
  formatZipBR,
} from '@/lib/utils';

type OrdersTab = 'lista' | 'nova-venda';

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

interface DraftSaleLine {
  productId: string;
  variantSku: string;
  quantity: string;
}

interface AdminOrdersManagerProps {
  canWrite: boolean;
}

export function AdminOrdersManager({ canWrite }: AdminOrdersManagerProps) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeTab: OrdersTab =
    canWrite && searchParams.get('aba') === 'nova-venda'
      ? 'nova-venda'
      : 'lista';

  function handleTabChange(nextTab: OrdersTab) {
    const nextUrl =
      nextTab === 'nova-venda' ? `${pathname}?aba=nova-venda` : pathname;
    router.replace(nextUrl, { scroll: false });
  }
  const [statusFilter, setStatusFilter] = useState<OrderStatus | ''>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    orderId: string;
    action: 'confirm' | 'cancel';
  } | null>(null);
  const [confirmExpire, setConfirmExpire] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expiring, setExpiring] = useState(false);
  const [referenceNowMs] = useState(() => Date.now());

  // Estado venda manual
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [fulfillment, setFulfillment] =
    useState<FulfillmentMethod>('pickup_lafaiete');
  const [discountText, setDiscountText] = useState('0');
  const [markAsPaid, setMarkAsPaid] = useState(true);
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<DraftSaleLine[]>([]);
  const [submittingSale, setSubmittingSale] = useState(false);

  const ordersQuery = useQuery(adminOrdersQueryOptions(statusFilter));
  const inventoryQuery = useQuery(adminInventoryOverviewQueryOptions(2));

  const orders = ordersQuery.data?.items ?? [];
  const summary = ordersQuery.data?.summary;
  const availableSkus = (inventoryQuery.data?.items ?? []).filter(
    (item) => item.isProductActive && item.currentStock > 0,
  );

  const normalizedSearch = searchTerm.trim().toLowerCase();
  const filteredOrders = orders.filter((order) => {
    if (!normalizedSearch) return true;
    return (
      order.code.toLowerCase().includes(normalizedSearch) ||
      order.customerName.toLowerCase().includes(normalizedSearch) ||
      (order.customerEmail ?? '').toLowerCase().includes(normalizedSearch)
    );
  });

  const activeLines =
    lines.length > 0
      ? lines
      : availableSkus[0]
        ? [
            {
              productId: availableSkus[0].productId,
              variantSku: availableSkus[0].variantSku,
              quantity: '1',
            },
          ]
        : [];

  const draftSubtotal = activeLines.reduce((acc, line) => {
    const skuItem = availableSkus.find(
      (item) =>
        item.productId === line.productId &&
        item.variantSku === line.variantSku,
    );
    const qty = Math.max(0, Math.trunc(Number(line.quantity || '0')));
    return acc + (skuItem ? skuItem.price * qty : 0);
  }, 0);
  const draftDiscount = Math.max(0, Number(discountText.replace(',', '.')) || 0);
  const draftTotal = Math.max(0, draftSubtotal - draftDiscount);

  const saleValidationError = (() => {
    const qtyBySku = new Map<string, { sku: string; totalQty: number; max: number }>();
    for (const line of activeLines) {
      const skuItem = availableSkus.find(
        (item) =>
          item.productId === line.productId &&
          item.variantSku === line.variantSku,
      );
      if (!skuItem) continue;
      const qty = Math.max(0, Math.trunc(Number(line.quantity || '0')));
      const key = `${line.productId}::${line.variantSku}`;
      const existing = qtyBySku.get(key);
      if (existing) {
        existing.totalQty += qty;
      } else {
        qtyBySku.set(key, {
          sku: skuItem.variantSku,
          totalQty: qty,
          max: skuItem.currentStock,
        });
      }
    }

    for (const entry of qtyBySku.values()) {
      if (entry.totalQty > entry.max) {
        return `quantidade informada excede o estoque disponível de ${entry.sku} (${entry.max} un.).`;
      }
    }

    if (draftSubtotal > 0 && draftDiscount >= draftSubtotal) {
      return 'o desconto deve ser menor que o subtotal do pedido.';
    }

    return null;
  })();

  async function invalidateAll() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'inventory'] }),
      queryClient.invalidateQueries({
        queryKey: ['admin', 'catalog', 'products'],
      }),
      queryClient.invalidateQueries({ queryKey: ['catalog', 'featured'] }),
    ]);
  }

  async function handleConfirmPayment(order: AdminOrder) {
    setFeedback(null);
    setBusyId(order.id);
    try {
      const response = await fetch(
        `/api/admin/orders/${order.id}/confirm-payment`,
        { method: 'POST' },
      );
      const body = (await response.json()) as { message?: string };
      if (!response.ok) {
        setFeedback({
          type: 'error',
          text: body.message ?? 'não foi possível confirmar o pagamento.',
        });
        return;
      }
      setConfirmAction(null);
      await invalidateAll();
      setFeedback({
        type: 'success',
        text: `pagamento do pedido ${order.code} confirmado! baixa de estoque e lançamento financeiro disparados.`,
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancelOrder(order: AdminOrder) {
    setFeedback(null);
    setBusyId(order.id);
    try {
      const response = await fetch(`/api/admin/orders/${order.id}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Cancelado pela equipe no painel' }),
      });
      const body = (await response.json()) as { message?: string };
      if (!response.ok) {
        setFeedback({
          type: 'error',
          text: body.message ?? 'não foi possível cancelar a reserva.',
        });
        return;
      }
      setConfirmAction(null);
      await invalidateAll();
      setFeedback({
        type: 'success',
        text: `reserva ${order.code} cancelada e unidades devolvidas ao estoque disponível.`,
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleStatusChange(order: AdminOrder, nextStatus: OrderStatus) {
    setFeedback(null);
    setBusyId(order.id);
    try {
      const response = await fetch(`/api/admin/orders/${order.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const body = (await response.json()) as { message?: string };
      if (!response.ok) {
        setFeedback({
          type: 'error',
          text: body.message ?? 'não foi possível atualizar a etapa do pedido.',
        });
        return;
      }
      await invalidateAll();
      setFeedback({
        type: 'success',
        text: `pedido ${order.code} atualizado para "${ORDER_STATUS_LABELS[nextStatus]}".`,
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleExpireOverdue() {
    setFeedback(null);
    setExpiring(true);
    try {
      const response = await fetch('/api/admin/orders/expire-reservations', {
        method: 'POST',
      });
      const body = (await response.json()) as {
        expiredCount?: number;
        codes?: string[];
        message?: string;
      };
      if (!response.ok) {
        setFeedback({
          type: 'error',
          text: body.message ?? 'não foi possível expirar reservas vencidas.',
        });
        return;
      }
      setConfirmExpire(false);
      await invalidateAll();
      setFeedback({
        type: 'success',
        text:
          (body.expiredCount ?? 0) > 0
            ? `${body.expiredCount} reserva(s) expirada(s) e liberada(s) no estoque: ${(body.codes ?? []).join(', ')}.`
            : 'nenhuma reserva vencida encontrada no momento.',
      });
    } finally {
      setExpiring(false);
    }
  }

  async function handleCreateManualSale(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setFeedback(null);

    if (activeLines.length === 0) {
      setFeedback({
        type: 'error',
        text: 'adicione pelo menos uma peça com estoque disponível.',
      });
      return;
    }

    if (saleValidationError) {
      setFeedback({
        type: 'error',
        text: saleValidationError,
      });
      return;
    }

    setSubmittingSale(true);
    try {
      const response = await fetch('/api/admin/orders/manual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim() || undefined,
          customerEmail: customerEmail.trim() || undefined,
          fulfillmentMethod: fulfillment,
          discountAmount: draftDiscount,
          markAsPaid,
          notes: notes.trim() || undefined,
          items: activeLines.map((line) => ({
            productId: line.productId,
            variantSku: line.variantSku,
            quantity: Math.max(1, Math.trunc(Number(line.quantity || '1'))),
          })),
        }),
      });
      const body = (await response.json()) as {
        order?: AdminOrder;
        message?: string;
      };
      if (!response.ok || !body.order) {
        setFeedback({
          type: 'error',
          text: body.message ?? 'não foi possível registrar a venda manual.',
        });
        return;
      }

      setCustomerName('');
      setCustomerPhone('');
      setCustomerEmail('');
      setDiscountText('0');
      setNotes('');
      setLines([]);
      await invalidateAll();
      handleTabChange('lista');
      setFeedback({
        type: 'success',
        text: markAsPaid
          ? `venda ${body.order.code} registrada como paga! estoque baixado e receita lançada.`
          : `reserva manual ${body.order.code} criada aguardando Pix.`,
      });
    } finally {
      setSubmittingSale(false);
    }
  }

  return (
    <div className="space-y-6">
      {summary && (
        <section
          aria-label="indicadores de pedidos"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="space-y-1 rounded-card border border-border-subtle bg-surface-white p-5">
            <p className="text-xs lowercase text-brand-cafe-muted">
              aguardando Pix
            </p>
            <p className="font-display text-3xl font-light text-brand-terracota">
              {summary.awaitingPaymentCount}
            </p>
            <p className="text-xs text-brand-cafe-muted">
              {summary.overdueReservationsCount} vencida(s)
            </p>
          </div>

          <div className="space-y-1 rounded-card border border-border-subtle bg-surface-white p-5">
            <p className="text-xs lowercase text-brand-cafe-muted">
              pedidos pagos / ativos
            </p>
            <p className="font-display text-3xl font-light text-brand-cafe">
              {summary.paidOrdersCount}
            </p>
            <p className="text-xs text-brand-cafe-muted">
              de {summary.totalOrders} registrado(s)
            </p>
          </div>

          <div className="space-y-1 rounded-card border border-border-subtle bg-surface-white p-5">
            <p className="text-xs lowercase text-brand-cafe-muted">
              receita confirmada
            </p>
            <p className="font-display text-2xl font-bold text-brand-cafe">
              {formatCurrencyBRL(summary.confirmedRevenue)}
            </p>
            <p className="text-xs text-brand-cafe-muted">
              vitrine + vendas manuais
            </p>
          </div>

          <div className="space-y-1 rounded-card border border-border-subtle bg-surface-white p-5">
            <p className="text-xs lowercase text-brand-cafe-muted">
              margem estimada
            </p>
            <p className="font-display text-2xl font-bold text-brand-cafe">
              {formatCurrencyBRL(summary.estimatedMargin)}
            </p>
            <p className="text-xs text-brand-cafe-muted">
              receita − custo unitário
            </p>
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
        <nav aria-label="visões de pedidos" className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleTabChange('lista')}
            aria-pressed={activeTab === 'lista'}
            className={cn(
              'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill px-4 text-sm font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              activeTab === 'lista'
                ? 'bg-brand-terracota text-surface-white'
                : 'border border-border-subtle bg-surface-white text-brand-cafe hover:bg-surface-card',
            )}
          >
            <ReceiptText className="h-4 w-4" aria-hidden="true" />
            pedidos &amp; reservas ({orders.length})
          </button>

          {canWrite && (
            <button
              type="button"
              onClick={() => handleTabChange('nova-venda')}
              aria-pressed={activeTab === 'nova-venda'}
              className={cn(
                'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill px-4 text-sm font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                activeTab === 'nova-venda'
                  ? 'bg-brand-terracota text-surface-white'
                  : 'border border-border-subtle bg-surface-white text-brand-cafe hover:bg-surface-card',
              )}
            >
              <ShoppingCart className="h-4 w-4" aria-hidden="true" />
              registrar venda manual
            </button>
          )}
        </nav>

        {canWrite &&
          summary &&
          summary.overdueReservationsCount > 0 &&
          activeTab === 'lista' &&
          (confirmExpire ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                disabled={expiring}
                onClick={() => void handleExpireOverdue()}
              >
                {expiring && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                confirmar expiração ({summary.overdueReservationsCount})
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setConfirmExpire(false)}
              >
                cancelar
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmExpire(true)}
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
              expirar vencidas ({summary.overdueReservationsCount})
            </Button>
          ))}
      </div>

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

      {activeTab === 'lista' && (
        <section className="space-y-4 rounded-card border border-border-subtle bg-surface-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-brand-cafe-muted"
                aria-hidden="true"
              />
              <label htmlFor="ord-search" className="sr-only">
                buscar por código ou cliente
              </label>
              <Input
                id="ord-search"
                placeholder="buscar código ou cliente..."
                className="pl-10"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="ord-status-filter"
                className="text-xs lowercase text-brand-cafe-muted"
              >
                status:
              </label>
              <select
                id="ord-status-filter"
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value as OrderStatus | '')
                }
                className="min-h-11 rounded-media border border-border-subtle bg-surface-white px-3 text-sm lowercase text-brand-cafe focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">todos</option>
                {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map(
                  (key) => (
                    <option key={key} value={key}>
                      {ORDER_STATUS_LABELS[key]}
                    </option>
                  ),
                )}
              </select>
            </div>
          </div>

          {ordersQuery.isLoading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((idx) => (
                <Skeleton key={idx} className="h-24 w-full" />
              ))}
            </div>
          ) : ordersQuery.error ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-media border border-brand-terracota bg-brand-terracota/10 p-4 text-sm text-brand-cafe"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
              <p>
                {ordersQuery.error instanceof Error
                  ? ordersQuery.error.message
                  : 'erro ao carregar pedidos.'}
              </p>
            </div>
          ) : filteredOrders.length === 0 ? (
            <p className="rounded-media border border-border-subtle bg-surface-card p-5 text-sm text-brand-cafe-muted">
              nenhum pedido encontrado.
            </p>
          ) : (
            <div className="divide-y divide-border-subtle">
              {filteredOrders.map((order) => {
                const isBusy = busyId === order.id;
                const isOverdue =
                  order.status === 'awaiting_payment' &&
                  Boolean(order.reservedUntil) &&
                  new Date(order.reservedUntil as string).getTime() <
                    referenceNowMs;
                const isConfirming =
                  confirmAction?.orderId === order.id &&
                  confirmAction.action === 'confirm';
                const isCancelling =
                  confirmAction?.orderId === order.id &&
                  confirmAction.action === 'cancel';

                return (
                  <article key={order.id} className="space-y-3 py-5 first:pt-2">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-lg font-bold text-brand-cafe">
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
                          <Badge variant="areia">
                            {order.channel === 'manual_admin'
                              ? 'venda manual'
                              : 'vitrine'}
                          </Badge>
                          {isOverdue && (
                            <Badge variant="terracota">prazo vencido</Badge>
                          )}
                        </div>
                        <p className="text-sm text-brand-cafe">
                          {order.customerName}
                          {order.customerPhone
                            ? ` · ${formatPhoneBR(order.customerPhone)}`
                            : ''}
                          {order.customerCpf
                            ? ` · CPF ${formatCpfBR(order.customerCpf)}`
                            : ''}
                        </p>
                        {order.shippingAddress && (
                          <p className="text-xs leading-relaxed text-brand-cafe-muted">
                            envio:{' '}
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
                        <p className="text-xs text-brand-cafe-muted">
                          {formatDateTimePt(order.createdAt)} ·{' '}
                          {FULFILLMENT_LABELS[order.fulfillmentMethod]}
                          {order.reservedUntil &&
                          order.status === 'awaiting_payment'
                            ? ` · reserva até ${formatDateTimePt(order.reservedUntil)}`
                            : ''}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="font-display text-xl font-bold text-brand-cafe">
                          {formatCurrencyBRL(order.totalAmount)}
                        </p>
                        <p className="text-xs text-brand-cafe-muted">
                          margem est.: {formatCurrencyBRL(order.estimatedMargin)}
                        </p>
                      </div>
                    </div>

                    <ul className="space-y-1 rounded-media border border-border-subtle bg-surface-card p-3 text-xs text-brand-cafe">
                      {order.items.map((item) => (
                        <li
                          key={`${order.id}-${item.variantSku}`}
                          className="flex flex-wrap justify-between gap-2"
                        >
                          <span className="lowercase">
                            {item.quantity}x {item.name} ({item.colorLabel}
                            {item.kitSize ? `, kit ${item.kitSize}` : ''}) ·{' '}
                            {item.variantSku}
                          </span>
                          <span className="font-medium">
                            {formatCurrencyBRL(item.lineTotal)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {canWrite && order.status === 'awaiting_payment' && (
                      <div className="flex flex-wrap items-center gap-2">
                        {isConfirming ? (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => void handleConfirmPayment(order)}
                            >
                              {isBusy && (
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                              )}
                              confirmar recebimento Pix
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setConfirmAction(null)}
                            >
                              voltar
                            </Button>
                          </>
                        ) : isCancelling ? (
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
                              onClick={() => setConfirmAction(null)}
                            >
                              voltar
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() =>
                                setConfirmAction({
                                  orderId: order.id,
                                  action: 'confirm',
                                })
                              }
                            >
                              confirmar Pix
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setConfirmAction({
                                  orderId: order.id,
                                  action: 'cancel',
                                })
                              }
                            >
                              cancelar e liberar estoque
                            </Button>
                          </>
                        )}
                      </div>
                    )}

                    {canWrite &&
                      order.status !== 'awaiting_payment' &&
                      order.status !== 'cancelled' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <label
                            htmlFor={`ord-stage-${order.id}`}
                            className="text-xs lowercase text-brand-cafe-muted"
                          >
                            etapa de entrega:
                          </label>
                          <select
                            id={`ord-stage-${order.id}`}
                            disabled={isBusy}
                            value={order.status}
                            onChange={(event) =>
                              void handleStatusChange(
                                order,
                                event.target.value as OrderStatus,
                              )
                            }
                            className="min-h-11 rounded-media border border-border-subtle bg-surface-white px-3 text-sm lowercase text-brand-cafe focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <option value="paid" disabled>
                              pago
                            </option>
                            <option value="preparing">em preparo</option>
                            <option value="ready_for_pickup">
                              pronto p/ retirada
                            </option>
                            <option value="shipped">enviado</option>
                            <option value="delivered">entregue</option>
                          </select>
                        </div>
                      )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {canWrite && activeTab === 'nova-venda' && (
        <form
          onSubmit={handleCreateManualSale}
          className="space-y-6 rounded-card border border-border-subtle bg-surface-white p-6 sm:p-8"
        >
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-light lowercase text-brand-cafe">
              registrar venda manual / feira / WhatsApp
            </h2>
            <p className="text-sm text-brand-cafe-muted">
              se marcar como já pago, o sistema baixa o estoque imediatamente e
              dispara o lançamento financeiro.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="manual-customer-name"
                className="block text-sm font-medium lowercase text-brand-cafe"
              >
                nome do cliente
              </label>
              <Input
                id="manual-customer-name"
                required
                placeholder="ex.: Beatriz Santos"
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="manual-customer-phone"
                className="block text-sm font-medium lowercase text-brand-cafe"
              >
                WhatsApp (opcional)
              </label>
              <Input
                id="manual-customer-phone"
                placeholder="(31) 99999-9999"
                value={customerPhone}
                onChange={(event) => setCustomerPhone(event.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="manual-customer-email"
                className="block text-sm font-medium lowercase text-brand-cafe"
              >
                e-mail (opcional)
              </label>
              <Input
                id="manual-customer-email"
                type="email"
                placeholder="cliente@exemplo.com"
                value={customerEmail}
                onChange={(event) => setCustomerEmail(event.target.value)}
              />
            </div>
          </div>

          <div className="space-y-3 border-t border-border-subtle pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-normal lowercase text-brand-cafe">
                peças da venda
              </h3>
              {availableSkus.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setLines([
                      ...activeLines,
                      {
                        productId: availableSkus[0].productId,
                        variantSku: availableSkus[0].variantSku,
                        quantity: '1',
                      },
                    ])
                  }
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  adicionar item
                </Button>
              )}
            </div>

            {availableSkus.length === 0 ? (
              <p className="rounded-media border border-border-subtle bg-surface-card p-4 text-sm text-brand-cafe-muted">
                nenhuma variante com estoque disponível no momento.
              </p>
            ) : (
              <div className="space-y-3">
                {activeLines.map((line, idx) => {
                  const selectedSkuItem = availableSkus.find(
                    (sku) =>
                      sku.productId === line.productId &&
                      sku.variantSku === line.variantSku,
                  );
                  return (
                  <div
                    key={idx}
                    className="grid gap-3 rounded-media border border-border-subtle bg-surface-card p-4 sm:grid-cols-[1fr_140px_auto]"
                  >
                    <div className="space-y-1">
                      <label
                        htmlFor={`sale-sku-${idx}`}
                        className="text-xs lowercase text-brand-cafe-muted"
                      >
                        peça / SKU
                      </label>
                      <select
                        id={`sale-sku-${idx}`}
                        value={`${line.productId}::${line.variantSku}`}
                        onChange={(event) => {
                          const [pId, sku] = event.target.value.split('::');
                          setLines(
                            activeLines.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    productId: pId ?? '',
                                    variantSku: sku ?? '',
                                  }
                                : item,
                            ),
                          );
                        }}
                        className="flex min-h-11 w-full rounded-media border border-border-subtle bg-surface-white px-3 text-sm text-brand-cafe"
                      >
                        {availableSkus.map((sku) => (
                          <option
                            key={`${sku.productId}::${sku.variantSku}`}
                            value={`${sku.productId}::${sku.variantSku}`}
                          >
                            {sku.productName} ({sku.colorLabel}
                            {sku.kitSize ? ` · kit ${sku.kitSize}` : ''}) —{' '}
                            {formatCurrencyBRL(sku.price)} (disp.:{' '}
                            {sku.currentStock})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor={`sale-qty-${idx}`}
                        className="text-xs lowercase text-brand-cafe-muted"
                      >
                        quantidade
                      </label>
                      <Input
                        id={`sale-qty-${idx}`}
                        type="number"
                        min={1}
                        max={selectedSkuItem?.currentStock}
                        required
                        value={line.quantity}
                        onChange={(event) =>
                          setLines(
                            activeLines.map((item, i) =>
                              i === idx
                                ? { ...item, quantity: event.target.value }
                                : item,
                            ),
                          )
                        }
                      />
                    </div>

                    {activeLines.length > 1 && (
                      <div className="flex items-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label="remover item da venda"
                          onClick={() =>
                            setLines(activeLines.filter((_, i) => i !== idx))
                          }
                        >
                          <Trash2 className="h-4 w-4 text-brand-terracota" aria-hidden="true" />
                        </Button>
                      </div>
                    )}
                  </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid gap-4 border-t border-border-subtle pt-5 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="manual-fulfillment"
                className="block text-sm font-medium lowercase text-brand-cafe"
              >
                entrega / retirada
              </label>
              <select
                id="manual-fulfillment"
                value={fulfillment}
                onChange={(event) =>
                  setFulfillment(event.target.value as FulfillmentMethod)
                }
                className="flex min-h-11 w-full rounded-media border border-border-subtle bg-surface-white px-3 text-sm lowercase text-brand-cafe"
              >
                <option value="pickup_lafaiete">
                  retirada em Conselheiro Lafaiete
                </option>
                <option value="pickup_congonhas">retirada em Congonhas</option>
                <option value="shipping">envio p/ todo o Brasil</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="manual-discount"
                className="block text-sm font-medium lowercase text-brand-cafe"
              >
                desconto (R$)
              </label>
              <Input
                id="manual-discount"
                type="number"
                step="0.01"
                min="0"
                value={discountText}
                onChange={(event) => setDiscountText(event.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="manual-notes"
                className="block text-sm font-medium lowercase text-brand-cafe"
              >
                observações (opcional)
              </label>
              <Input
                id="manual-notes"
                placeholder="ex.: feira de sábado"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </div>
          </div>

          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm lowercase text-brand-cafe">
            <input
              type="checkbox"
              checked={markAsPaid}
              onChange={(event) => setMarkAsPaid(event.target.checked)}
              className="accent-brand-terracota"
            />
            pagamento já confirmado (baixa estoque imediatamente e registra no
            financeiro)
          </label>

          {saleValidationError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-media border border-brand-terracota bg-brand-terracota/10 p-3 text-xs font-medium text-brand-cafe"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota"
                aria-hidden="true"
              />
              <span>{saleValidationError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border-subtle pt-5">
            <div className="text-sm text-brand-cafe">
              <span className="text-brand-cafe-muted">subtotal: </span>
              {formatCurrencyBRL(draftSubtotal)}
              {draftDiscount > 0 && (
                <span className="text-brand-cafe-muted">
                  {' '}
                  − desc. {formatCurrencyBRL(draftDiscount)}
                </span>
              )}{' '}
              · <strong>total: {formatCurrencyBRL(draftTotal)}</strong>
            </div>

            <Button
              type="submit"
              disabled={
                submittingSale ||
                availableSkus.length === 0 ||
                Boolean(saleValidationError)
              }
            >
              {submittingSale && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              {submittingSale
                ? 'registrando...'
                : markAsPaid
                  ? 'registrar venda paga'
                  : 'criar reserva Pix'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
