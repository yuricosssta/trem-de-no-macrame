'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  LogIn,
  Minus,
  Plus,
  RotateCcw,
  ShoppingBag,
  Trash2,
  UserCog,
} from 'lucide-react';
import { TremDeNoLogo } from '@/components/brand/TremDeNoLogo';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { authSessionQueryOptions } from '@/features/auth/queries/auth.queries';
import {
  PROFILE_FIELD_LABELS,
  type ProfileFieldKey,
} from '@/features/auth/types/auth.types';
import type { Order } from '@/features/orders/types/order.types';
import { cn, formatCurrencyBRL } from '@/lib/utils';
import { buildWhatsappUrl } from '@/lib/whatsapp';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  type BagItem,
  clearBag,
  hydrateBag,
  removeFromBag,
  setBagOpen,
  updateBagQuantity,
} from '@/store/slices/bag.slice';
import {
  type FulfillmentPreference,
  setFulfillmentPreference,
} from '@/store/slices/preferences.slice';

const FULFILLMENT_OPTIONS: Array<{
  value: FulfillmentPreference;
  label: string;
  detail: string;
}> = [
  {
    value: 'pickup_lafaiete',
    label: 'retirada em Conselheiro Lafaiete (MG)',
    detail: 'sem frete · combinamos horário',
  },
  {
    value: 'pickup_congonhas',
    label: 'retirada em Congonhas (MG)',
    detail: 'entrega regional combinada',
  },
  {
    value: 'shipping',
    label: 'envio para todo o Brasil',
    detail: 'cálculo de frete no atendimento',
  },
];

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

export function BagDrawer() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { items, isOpen } = useAppSelector((state) => state.bag);
  const fulfillment = useAppSelector((state) => state.preferences.fulfillment);

  const {
    data: session,
    refetch: refetchSession,
    isFetching: isSessionFetching,
  } = useQuery(authSessionQueryOptions());

  useEffect(() => {
    if (isOpen) {
      void refetchSession();
    }
  }, [isOpen, refetchSession]);
  const isAuthenticated = Boolean(session?.authenticated && session.user);
  const missingProfileFields: ProfileFieldKey[] =
    isAuthenticated && session?.user?.profileCompletion
      ? fulfillment === 'shipping'
        ? session.user.profileCompletion.missingForShipping
        : session.user.profileCompletion.missingForPickup
      : [];
  const hasIncompleteProfile =
    isAuthenticated && missingProfileFields.length > 0;
  const completeProfileHref = `/conta/dados?motivo=reserva&entrega=${fulfillment}&next=${encodeURIComponent('/?sacola=1')}`;

  const [submitting, setSubmitting] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<
    | { type: 'single'; item: BagItem; label: string }
    | { type: 'clear'; items: BagItem[]; label: string }
    | null
  >(null);

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0,
  );

  const selectedFulfillment = FULFILLMENT_OPTIONS.find(
    (opt) => opt.value === fulfillment,
  );

  function buildOrderWhatsappUrl(order: Order): string | null {
    const lines = [
      `olá, trem de nó! acabei de fazer a reserva ${order.code}:`,
      ...order.items.map(
        (item) =>
          `• ${item.quantity}x ${item.name} (${item.colorLabel}${item.kitSize ? `, kit com ${item.kitSize}` : ''}) — ${formatCurrencyBRL(item.lineTotal)}`,
      ),
      `total: ${formatCurrencyBRL(order.totalAmount)}`,
      `entrega: ${selectedFulfillment?.label ?? 'a combinar'}`,
      'segue meu comprovante Pix para confirmação.',
    ];
    return buildWhatsappUrl(lines.join('\n'));
  }

  function handleRemoveItem(item: BagItem) {
    setUndoSnapshot({
      type: 'single',
      item,
      label: `${item.typeLabel} ${item.name} removido da sacola.`,
    });
    dispatch(removeFromBag(item.variantSku));
  }

  function handleClearClick() {
    if (!confirmClear) {
      setConfirmClear(true);
      window.setTimeout(() => setConfirmClear(false), 4000);
      return;
    }
    setUndoSnapshot({
      type: 'clear',
      items,
      label: 'sacola esvaziada.',
    });
    dispatch(clearBag());
    setConfirmClear(false);
  }

  function handleUndo() {
    if (!undoSnapshot) return;
    if (undoSnapshot.type === 'clear') {
      dispatch(hydrateBag(undoSnapshot.items));
    } else {
      const exists = items.some(
        (existing) => existing.variantSku === undoSnapshot.item.variantSku,
      );
      if (!exists) {
        dispatch(hydrateBag([...items, undoSnapshot.item]));
      }
    }
    setUndoSnapshot(null);
  }

  async function handleReserveOrder() {
    if (items.length === 0 || !isAuthenticated) return;
    setOrderError(null);
    setSubmitting(true);

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fulfillmentMethod: fulfillment,
          items: items.map((item) => ({
            productId: item.productId,
            variantSku: item.variantSku,
            quantity: item.quantity,
          })),
        }),
      });

      const body = (await response.json()) as {
        order?: Order;
        message?: string;
        code?: string;
      };

      if (response.status === 422 && body.code === 'INCOMPLETE_PROFILE') {
        await queryClient.invalidateQueries({ queryKey: ['auth', 'session'] });
        dispatch(setBagOpen(false));
        router.push(completeProfileHref);
        return;
      }

      if (!response.ok || !body.order) {
        setOrderError(
          body.message ?? 'não foi possível reservar suas peças agora.',
        );
        return;
      }

      setCreatedOrder(body.order);
      setUndoSnapshot(null);
      dispatch(clearBag());
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['catalog', 'featured'] }),
        queryClient.invalidateQueries({ queryKey: ['orders', 'me'] }),
      ]);
    } catch {
      setOrderError(
        'erro de conexão ao registrar a reserva. tente novamente.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const orderWhatsappUrl = createdOrder
    ? buildOrderWhatsappUrl(createdOrder)
    : null;

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        dispatch(setBagOpen(open));
        if (!open) {
          setOrderError(null);
          if (items.length === 0) {
            setCreatedOrder(null);
          }
        }
      }}
    >
      <SheetContent side="right" className="bg-surface-white">
        <SheetHeader>
          <SheetTitle>sua sacola</SheetTitle>
          <SheetDescription>
            reserva com baixa de estoque protegida e pagamento via Pix.
          </SheetDescription>
        </SheetHeader>

        {undoSnapshot && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-between gap-3 border-b border-border-subtle bg-brand-areia px-6 py-2.5 text-xs text-brand-cafe"
          >
            <span>{undoSnapshot.label}</span>
            <button
              type="button"
              onClick={handleUndo}
              className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-pill px-3 font-medium lowercase text-brand-terracota underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              desfazer
            </button>
          </div>
        )}

        {createdOrder && items.length === 0 ? (
          <div className="flex flex-1 flex-col justify-center gap-5 px-6 py-8">
            <div className="space-y-2 rounded-card border border-brand-oliva bg-brand-oliva/20 p-5 text-brand-cafe">
              <div className="flex items-center gap-2 font-medium lowercase">
                <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                reserva confirmada!
              </div>
              <p className="font-display text-2xl font-bold tracking-wide">
                {createdOrder.code}
              </p>
              <p className="text-xs leading-relaxed text-brand-cafe-muted">
                suas peças estão reservadas para você
                {createdOrder.reservedUntil
                  ? ` até ${formatDateTimePt(createdOrder.reservedUntil)}`
                  : ''}
                . total: <strong>{formatCurrencyBRL(createdOrder.totalAmount)}</strong>.
              </p>
            </div>

            {createdOrder.paymentInstructions && (
              <p className="rounded-media border border-border-subtle bg-surface-card p-4 text-xs leading-relaxed text-brand-cafe-muted">
                {createdOrder.paymentInstructions}
              </p>
            )}

            <div className="space-y-2">
              {orderWhatsappUrl && (
                <Button asChild size="lg" className="w-full">
                  <a
                    href={orderWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    enviar comprovante no WhatsApp
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                </Button>
              )}
              <Button
                asChild
                variant="outline"
                className="w-full"
                onClick={() => dispatch(setBagOpen(false))}
              >
                <Link href="/conta">ver em meus pedidos</Link>
              </Button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-pill bg-surface-card text-brand-terracota">
              <ShoppingBag className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="font-display text-lg lowercase text-brand-cafe">
                sua sacola está vazia
              </p>
              <p className="text-sm text-brand-cafe-muted">
                escolha uma peça feita à mão na vitrine para começar seu pedido.
              </p>
            </div>
            <Button
              variant="outline"
              onClick={() => dispatch(setBagOpen(false))}
            >
              explorar a vitrine
            </Button>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              <section aria-labelledby="bag-step-items" className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3
                    id="bag-step-items"
                    className="text-sm font-medium lowercase text-brand-cafe"
                  >
                    1. itens ({totalCount})
                  </h3>
                  <button
                    type="button"
                    onClick={handleClearClick}
                    className={cn(
                      'inline-flex min-h-11 items-center rounded-pill px-3 text-xs font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      confirmClear
                        ? 'bg-brand-terracota text-surface-white'
                        : 'text-brand-cafe-muted hover:bg-surface-card hover:text-brand-terracota',
                    )}
                  >
                    {confirmClear ? 'confirmar esvaziar?' : 'esvaziar sacola'}
                  </button>
                </div>

                <ul className="space-y-3" aria-label="itens na sacola">
                  {items.map((item) => (
                    <li
                      key={item.variantSku}
                      className="rounded-media border border-border-subtle bg-surface-card p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-0.5">
                          <p className="text-sm lowercase text-brand-cafe">
                            <span className="font-normal">
                              {item.typeLabel}{' '}
                            </span>
                            <span className="font-bold">{item.name}</span>
                          </p>
                          <p className="text-xs lowercase text-brand-cafe-muted">
                            cor: {item.colorLabel}
                            {item.kitSize ? ` · kit com ${item.kitSize}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item)}
                          aria-label={`remover ${item.typeLabel} ${item.name} da sacola`}
                          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-pill text-brand-cafe-muted transition-colors hover:bg-brand-areia hover:text-brand-terracota active:bg-brand-areia focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-3">
                        <div className="inline-flex items-center gap-1 rounded-pill border border-border-subtle bg-surface-white p-0.5">
                          <button
                            type="button"
                            disabled={item.quantity <= 1}
                            onClick={() => {
                              setUndoSnapshot(null);
                              dispatch(
                                updateBagQuantity({
                                  variantSku: item.variantSku,
                                  delta: -1,
                                }),
                              );
                            }}
                            aria-label="diminuir quantidade"
                            className="inline-flex h-11 w-11 items-center justify-center rounded-pill text-brand-cafe transition-colors hover:bg-surface-card disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <Minus className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <span className="min-w-7 text-center text-sm font-medium text-brand-cafe">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={
                              item.isUnique || item.quantity >= item.maxStock
                            }
                            onClick={() => {
                              setUndoSnapshot(null);
                              dispatch(
                                updateBagQuantity({
                                  variantSku: item.variantSku,
                                  delta: 1,
                                }),
                              );
                            }}
                            aria-label="aumentar quantidade"
                            className="inline-flex h-11 w-11 items-center justify-center rounded-pill text-brand-cafe transition-colors hover:bg-surface-card disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                        <span className="text-sm font-bold text-brand-cafe">
                          {formatCurrencyBRL(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              <fieldset className="space-y-3 border-t border-border-subtle pt-5">
                <legend className="text-sm font-medium lowercase text-brand-cafe">
                  2. retirada ou envio
                </legend>
                <div className="space-y-2">
                  {FULFILLMENT_OPTIONS.map((option) => {
                    const active = fulfillment === option.value;
                    return (
                      <label
                        key={option.value}
                        className={cn(
                          'flex min-h-12 cursor-pointer items-start gap-3 rounded-media border p-3 transition-colors',
                          active
                            ? 'border-brand-terracota bg-brand-areia/60'
                            : 'border-border-subtle bg-surface-white hover:bg-surface-card',
                        )}
                      >
                        <input
                          type="radio"
                          name="fulfillment"
                          value={option.value}
                          checked={active}
                          onChange={() =>
                            dispatch(setFulfillmentPreference(option.value))
                          }
                          className="mt-1 h-4 w-4 accent-brand-terracota"
                        />
                        <span className="flex flex-col">
                          <span className="text-sm font-medium text-brand-cafe">
                            {option.label}
                          </span>
                          <span className="text-xs lowercase text-brand-cafe-muted">
                            {option.detail}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            </div>

            <div className="space-y-3 border-t border-border-subtle bg-surface-card px-6 py-5">
              <div className="flex items-center justify-between text-brand-cafe">
                <span className="text-sm lowercase">subtotal</span>
                <span className="text-lg font-bold">
                  {formatCurrencyBRL(subtotal)}
                </span>
              </div>

              {orderError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-media border border-brand-terracota bg-brand-terracota/10 p-3 text-xs text-brand-cafe"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota"
                    aria-hidden="true"
                  />
                  <span>{orderError}</span>
                </div>
              )}

              {isAuthenticated ? (
                hasIncompleteProfile && isSessionFetching ? (
                  <Button
                    type="button"
                    className="w-full"
                    size="lg"
                    disabled
                    role="status"
                    aria-live="polite"
                  >
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    verificando seus dados...
                  </Button>
                ) : hasIncompleteProfile ? (
                  <>
                    <div
                      role="status"
                      className="space-y-1.5 rounded-media border border-brand-terracota/50 bg-surface-white p-3.5 text-xs text-brand-cafe"
                    >
                      <p className="font-medium lowercase">
                        falta pouco para reservar suas peças
                      </p>
                      <p className="leading-relaxed text-brand-cafe-muted">
                        para{' '}
                        {fulfillment === 'shipping'
                          ? 'envio'
                          : 'retirada local'}
                        , complete:{' '}
                        <strong className="text-brand-cafe">
                          {missingProfileFields
                            .map((field) => PROFILE_FIELD_LABELS[field])
                            .join(', ')}
                        </strong>
                        . sua sacola continua salva aqui!
                      </p>
                    </div>
                    <Button
                      asChild
                      className="w-full"
                      size="lg"
                      onClick={() => dispatch(setBagOpen(false))}
                    >
                      <Link href={completeProfileHref}>
                        <UserCog className="h-4 w-4" aria-hidden="true" />
                        completar cadastro para reservar
                      </Link>
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="text-xs text-brand-cafe-muted">
                      ao confirmar, reservamos suas peças no estoque por 24h e
                      geramos o código do pedido para pagamento via Pix.
                    </p>
                    <Button
                      className="w-full"
                      size="lg"
                      disabled={submitting}
                      onClick={() => void handleReserveOrder()}
                    >
                      {submitting ? (
                        <>
                          <TremDeNoLogo
                            variant="symbol"
                            tone="on-terracota"
                            loader
                            className="h-5 w-auto"
                            aria-hidden="true"
                          />
                          reservando peças...
                        </>
                      ) : (
                        'reservar peças (Pix)'
                      )}
                    </Button>
                  </>
                )
              ) : (
                <>
                  <p className="text-xs text-brand-cafe-muted">
                    entre na sua conta para reservar as peças com segurança no
                    estoque. sua sacola continua salva aqui!
                  </p>
                  <Button
                    asChild
                    className="w-full"
                    size="lg"
                    onClick={() => dispatch(setBagOpen(false))}
                  >
                    <Link
                      href={`/entrar?next=${encodeURIComponent('/?sacola=1')}`}
                    >
                      <LogIn className="h-4 w-4" aria-hidden="true" />
                      entrar para reservar peças
                    </Link>
                  </Button>
                </>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
