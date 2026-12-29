'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  LogIn,
  Minus,
  Plus,
  RotateCcw,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { authSessionQueryOptions } from '@/features/auth/queries/auth.queries';
import { cn, formatCurrencyBRL } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  type BagItem,
  clearBag,
  hydrateBag,
  removeFromBag,
  setBagOpen,
  updateBagQuantity,
} from '@/store/slices/bag.slice';

export function BagDrawer() {
  const dispatch = useAppDispatch();
  const { items, isOpen } = useAppSelector((state) => state.bag);
  const { data: session } = useQuery(authSessionQueryOptions());
  const isAuthenticated = Boolean(session?.authenticated && session.user);

  const [confirmClear, setConfirmClear] = useState(false);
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

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        dispatch(setBagOpen(open));
      }}
    >
      <SheetContent side="right" className="bg-surface-white">
        <SheetHeader>
          <SheetTitle>sua sacola</SheetTitle>
          <SheetDescription>
            confira suas peças antes de revisar entrega, dados e pagamento.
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
              className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-pill px-3 font-medium lowercase text-brand-terracota underline-offset-4 transition-colors hover:underline active:bg-surface-card active:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
              asChild
              variant="outline"
              onClick={() => dispatch(setBagOpen(false))}
            >
              <Link href="/#vitrine">explorar a vitrine</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-medium lowercase text-brand-cafe">
                  itens ({totalCount})
                </h3>
                <button
                  type="button"
                  onClick={handleClearClick}
                  className={cn(
                    'inline-flex min-h-11 items-center rounded-pill px-3 text-xs font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    confirmClear
                      ? 'bg-brand-terracota text-surface-white active:opacity-90'
                      : 'text-brand-cafe-muted hover:bg-surface-card hover:text-brand-terracota active:bg-brand-areia',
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
                    <div className="flex items-start gap-3">
                      <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-media border border-border-subtle bg-brand-areia">
                        {item.imageUrl ? (
                          <Image
                            src={item.imageUrl}
                            alt={`${item.typeLabel} ${item.name}`}
                            fill
                            unoptimized
                            sizes="56px"
                            className="object-cover"
                          />
                        ) : (
                          <ShoppingBag
                            className="h-5 w-5 text-brand-terracota"
                            aria-hidden="true"
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-0.5">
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
                          aria-label={`diminuir quantidade de ${item.name}`}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-pill text-brand-cafe transition-colors hover:bg-surface-card active:bg-brand-areia disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                          aria-label={`aumentar quantidade de ${item.name}`}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-pill text-brand-cafe transition-colors hover:bg-surface-card active:bg-brand-areia disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
            </div>

            <div className="space-y-3 border-t border-border-subtle bg-surface-card px-6 py-5">
              <div className="flex items-center justify-between text-brand-cafe">
                <span className="text-sm lowercase">subtotal</span>
                <span className="text-lg font-bold">
                  {formatCurrencyBRL(subtotal)}
                </span>
              </div>

              {isAuthenticated ? (
                <>
                  <p className="text-xs leading-relaxed text-brand-cafe-muted">
                    na próxima etapa você confere entrega, dados de contato e
                    pagamento via Pix antes de reservar.
                  </p>
                  <Button
                    asChild
                    className="w-full"
                    size="lg"
                    onClick={() => dispatch(setBagOpen(false))}
                  >
                    <Link href="/revisao">
                      revisar pedido
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-xs leading-relaxed text-brand-cafe-muted">
                    entre na sua conta para revisar entrega, dados e reservar
                    suas peças. sua sacola continua salva aqui!
                  </p>
                  <Button
                    asChild
                    className="w-full"
                    size="lg"
                    onClick={() => dispatch(setBagOpen(false))}
                  >
                    <Link href="/entrar?next=%2Frevisao">
                      <LogIn className="h-4 w-4" aria-hidden="true" />
                      entrar para revisar pedido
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
