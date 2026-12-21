'use client';

import { useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Minus,
  Plus,
  RotateCcw,
  ShoppingBag,
  Trash2,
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

export function BagDrawer() {
  const dispatch = useAppDispatch();
  const { items, isOpen } = useAppSelector((state) => state.bag);
  const fulfillment = useAppSelector((state) => state.preferences.fulfillment);

  const [submitting, setSubmitting] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [undoSnapshot, setUndoSnapshot] = useState<
    | { type: 'single'; item: BagItem; label: string }
    | { type: 'clear'; items: BagItem[]; label: string }
    | null
  >(null);
  const [checkoutNotice, setCheckoutNotice] = useState<{
    key: string;
    type: 'blocked' | 'unconfigured' | 'opened';
    url?: string;
    message: string;
  } | null>(null);

  const currentBagKey = `${fulfillment}:${items
    .map((item) => `${item.variantSku}x${item.quantity}`)
    .join(',')}`;
  const visibleCheckoutNotice =
    checkoutNotice && checkoutNotice.key === currentBagKey
      ? checkoutNotice
      : null;

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0,
  );

  const selectedFulfillment = FULFILLMENT_OPTIONS.find(
    (opt) => opt.value === fulfillment,
  );

  function buildOrderSummaryUrl(): string | null {
    const lines = [
      'olá, trem de nó! quero reservar as peças abaixo:',
      ...items.map(
        (item) =>
          `• ${item.quantity}x ${item.typeLabel} ${item.name} (${item.colorLabel}${item.kitSize ? `, kit com ${item.kitSize}` : ''}) — ${formatCurrencyBRL(item.unitPrice * item.quantity)}`,
      ),
      `subtotal: ${formatCurrencyBRL(subtotal)}`,
      `entrega: ${selectedFulfillment?.label ?? 'a combinar'}`,
      'pagamento preferencial: Pix manual',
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

  function handleCheckoutRedirect() {
    if (items.length === 0) return;
    setSubmitting(true);
    setCheckoutNotice(null);

    const whatsappUrl = buildOrderSummaryUrl();
    if (!whatsappUrl) {
      setSubmitting(false);
      setCheckoutNotice({
        key: currentBagKey,
        type: 'unconfigured',
        message:
          'o atendimento pelo WhatsApp está temporariamente indisponível — tente novamente em instantes.',
      });
      return;
    }

    const openedWindow = window.open(
      whatsappUrl,
      '_blank',
      'noopener,noreferrer',
    );

    if (!openedWindow) {
      setCheckoutNotice({
        key: currentBagKey,
        type: 'blocked',
        url: whatsappUrl,
        message:
          'seu navegador bloqueou a abertura automática. toque no botão abaixo para enviar o pedido pelo WhatsApp.',
      });
    } else {
      setCheckoutNotice({
        key: currentBagKey,
        type: 'opened',
        url: whatsappUrl,
        message:
          'resumo preparado no WhatsApp! se a conversa não abriu, use o atalho abaixo.',
      });
    }

    window.setTimeout(() => setSubmitting(false), 400);
  }

  return (
    <Sheet open={isOpen} onOpenChange={(open) => dispatch(setBagOpen(open))}>
      <SheetContent side="right" className="bg-surface-white">
        <SheetHeader>
          <SheetTitle>sua sacola</SheetTitle>
          <SheetDescription>
            reserva manual com pagamento facilitado via Pix.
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

        {items.length === 0 ? (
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
              <p className="text-xs text-brand-cafe-muted">
                ao continuar, enviamos o resumo para o WhatsApp e reservamos sua
                peça até a confirmação do Pix.
              </p>

              {visibleCheckoutNotice && (
                <div
                  role="status"
                  aria-live="polite"
                  className="space-y-2 rounded-media border border-border-subtle bg-surface-white p-3 text-xs text-brand-cafe"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota"
                      aria-hidden="true"
                    />
                    <span>{visibleCheckoutNotice.message}</span>
                  </div>
                  {visibleCheckoutNotice.url && (
                    <a
                      href={visibleCheckoutNotice.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-pill border border-brand-cafe px-4 text-xs font-medium lowercase text-brand-cafe transition-colors hover:bg-surface-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      abrir WhatsApp manualmente
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}

              <Button
                className="w-full"
                size="lg"
                disabled={submitting}
                onClick={handleCheckoutRedirect}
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
                    preparando pedido...
                  </>
                ) : (
                  'reservar via WhatsApp / Pix'
                )}
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
