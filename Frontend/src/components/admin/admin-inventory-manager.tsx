'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  History,
  Loader2,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  adminInventoryMovementsQueryOptions,
  adminInventoryOverviewQueryOptions,
} from '@/features/inventory/queries/inventory.queries';
import {
  MOVEMENT_TYPE_LABELS,
  type InventorySkuItem,
  type StockMovementType,
} from '@/features/inventory/types/inventory.types';
import { cn, formatCurrencyBRL } from '@/lib/utils';

type InventoryTab = 'saldo' | 'alertas' | 'historico';
type ManualMovementType = 'inbound' | 'manual_out' | 'adjustment';

const MANUAL_TYPE_OPTIONS: Array<{
  value: ManualMovementType;
  label: string;
  helper: string;
}> = [
  {
    value: 'inbound',
    label: 'entrada (soma ao saldo)',
    helper: 'reposição de produção ou compra de insumos/peças prontas.',
  },
  {
    value: 'manual_out',
    label: 'saída manual (subtrai)',
    helper: 'avaria, doação, brinde ou retirada fora de pedido.',
  },
  {
    value: 'adjustment',
    label: 'ajuste de inventário (define novo saldo)',
    helper: 'corrige o saldo após contagem física real.',
  },
];

function formatDateTimePt(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

interface AdminInventoryManagerProps {
  canWrite: boolean;
}

export function AdminInventoryManager({
  canWrite,
}: AdminInventoryManagerProps) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<InventoryTab>('saldo');
  const [searchTerm, setSearchTerm] = useState('');
  const [historySearchTerm, setHistorySearchTerm] = useState('');
  const [movementTypeFilter, setMovementTypeFilter] = useState<
    StockMovementType | ''
  >('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Estado do formulário de movimentação manual
  const [formOpen, setFormOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedSku, setSelectedSku] = useState('');
  const [movementType, setMovementType] =
    useState<ManualMovementType>('inbound');
  const [quantityText, setQuantityText] = useState('1');
  const [reason, setReason] = useState('');
  const [confirmingReduction, setConfirmingReduction] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const overviewQuery = useQuery(adminInventoryOverviewQueryOptions(2));
  const movementsQuery = useQuery(
    adminInventoryMovementsQueryOptions(movementTypeFilter),
  );

  const summary = overviewQuery.data?.summary;
  const allItems = overviewQuery.data?.items ?? [];
  const alerts = overviewQuery.data?.alerts ?? [];
  const movements = movementsQuery.data?.items ?? [];

  const normalizedSearch = searchTerm.trim().toLowerCase();
  const filteredItems = allItems.filter((item) => {
    if (!normalizedSearch) return true;
    return (
      item.productName.toLowerCase().includes(normalizedSearch) ||
      item.variantSku.toLowerCase().includes(normalizedSearch) ||
      item.colorLabel.toLowerCase().includes(normalizedSearch) ||
      item.categoryLabel.toLowerCase().includes(normalizedSearch)
    );
  });

  const selectedSkuItem =
    allItems.find(
      (item) =>
        item.productId === selectedProductId && item.variantSku === selectedSku,
    ) ?? null;

  const parsedQty = Math.max(0, Math.trunc(Number(quantityText || '0')));
  const previewStock = selectedSkuItem
    ? movementType === 'inbound'
      ? selectedSkuItem.currentStock + parsedQty
      : movementType === 'manual_out'
        ? selectedSkuItem.currentStock - parsedQty
        : parsedQty
    : null;
  const normalizedHistorySearch = historySearchTerm.trim().toLowerCase();
  const filteredMovements = movements.filter((mov) => {
    if (!normalizedHistorySearch) return true;
    return (
      mov.productName.toLowerCase().includes(normalizedHistorySearch) ||
      mov.variantSku.toLowerCase().includes(normalizedHistorySearch) ||
      mov.reason.toLowerCase().includes(normalizedHistorySearch) ||
      (mov.actorName ?? '').toLowerCase().includes(normalizedHistorySearch)
    );
  });

  const isReduction = Boolean(
    selectedSkuItem &&
      previewStock !== null &&
      previewStock < selectedSkuItem.currentStock,
  );

  const previewValidationError = !selectedSkuItem || previewStock === null
    ? null
    : previewStock < 0
      ? `saldo insuficiente para esta saída (máximo disponível: ${selectedSkuItem.currentStock}).`
      : selectedSkuItem.variationType === 'unique' &&
          previewStock + selectedSkuItem.reservedStock > 1
        ? 'peça única pode ter no máximo 1 unidade (somando disponível e reservado).'
        : movementType === 'adjustment' &&
            previewStock === selectedSkuItem.currentStock
          ? 'informe um saldo diferente do atual para registrar um ajuste.'
          : null;

  function openMovementForm(target?: InventorySkuItem) {
    setFeedback(null);
    setConfirmingReduction(false);
    const chosen = target ?? allItems[0];
    setSelectedProductId(chosen?.productId ?? '');
    setSelectedSku(chosen?.variantSku ?? '');
    setMovementType('inbound');
    setQuantityText('1');
    setReason('');
    setFormOpen(true);
  }

  async function invalidateInventory() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin', 'inventory'] }),
      queryClient.invalidateQueries({
        queryKey: ['admin', 'catalog', 'products'],
      }),
      queryClient.invalidateQueries({ queryKey: ['catalog', 'featured'] }),
    ]);
  }

  async function submitMovement() {
    setFeedback(null);
    setSubmitting(true);
    try {
      const response = await fetch('/api/admin/inventory/movements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: selectedProductId,
          variantSku: selectedSku,
          type: movementType,
          quantity: parsedQty,
          reason: reason.trim(),
        }),
      });
      const body = (await response.json()) as {
        message?: string;
        movement?: { variantSku: string; previousStock: number; newStock: number };
      };
      if (!response.ok || !body.movement) {
        setFeedback({
          type: 'error',
          text: body.message ?? 'não foi possível registrar a movimentação.',
        });
        return;
      }

      setConfirmingReduction(false);
      setFormOpen(false);
      setReason('');
      await invalidateInventory();
      setFeedback({
        type: 'success',
        text: `movimentação registrada para ${body.movement.variantSku}: saldo atualizado de ${body.movement.previousStock} para ${body.movement.newStock}.`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'erro de conexão ao registrar movimentação.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (previewValidationError) {
      return;
    }
    if (isReduction && !confirmingReduction) {
      setConfirmingReduction(true);
      return;
    }
    void submitMovement();
  }

  const isLoading = overviewQuery.isLoading;
  const loadError = overviewQuery.error ?? movementsQuery.error;

  return (
    <div className="space-y-6">
      {summary && (
        <section
          aria-label="indicadores de estoque"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="space-y-1 rounded-card border border-border-subtle bg-surface-white p-5">
            <p className="text-xs lowercase text-brand-cafe-muted">
              unidades disponíveis
            </p>
            <p className="font-display text-3xl font-light text-brand-cafe">
              {summary.totalAvailableUnits}
            </p>
            <p className="text-xs text-brand-cafe-muted">
              em {summary.totalActiveSkus} SKUs ativos
            </p>
          </div>

          <div className="space-y-1 rounded-card border border-border-subtle bg-surface-white p-5">
            <p className="text-xs lowercase text-brand-cafe-muted">
              unidades reservadas
            </p>
            <p className="font-display text-3xl font-light text-brand-cafe">
              {summary.totalReservedUnits}
            </p>
            <p className="text-xs text-brand-cafe-muted">
              aguardando pagamento Pix
            </p>
          </div>

          <div className="space-y-1 rounded-card border border-border-subtle bg-surface-white p-5">
            <p className="text-xs lowercase text-brand-cafe-muted">
              alertas de saldo
            </p>
            <p className="font-display text-3xl font-light text-brand-terracota">
              {summary.outOfStockCount + summary.lowStockCount}
            </p>
            <p className="text-xs text-brand-cafe-muted">
              {summary.outOfStockCount} sem estoque · {summary.lowStockCount} baixo
            </p>
          </div>

          <div className="space-y-1 rounded-card border border-border-subtle bg-surface-white p-5">
            <p className="text-xs lowercase text-brand-cafe-muted">
              valor em estoque (venda)
            </p>
            <p className="font-display text-2xl font-bold text-brand-cafe">
              {formatCurrencyBRL(summary.totalRetailValue)}
            </p>
            <p className="text-xs text-brand-cafe-muted">
              custo estimado: {formatCurrencyBRL(summary.totalCostValue)}
            </p>
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
        <nav aria-label="visões do estoque" className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('saldo')}
            aria-pressed={activeTab === 'saldo'}
            className={cn(
              'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill px-4 text-sm font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              activeTab === 'saldo'
                ? 'bg-brand-terracota text-surface-white'
                : 'border border-border-subtle bg-surface-white text-brand-cafe hover:bg-surface-card',
            )}
          >
            <Boxes className="h-4 w-4" aria-hidden="true" />
            saldo por SKU ({allItems.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('alertas')}
            aria-pressed={activeTab === 'alertas'}
            className={cn(
              'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill px-4 text-sm font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              activeTab === 'alertas'
                ? 'bg-brand-terracota text-surface-white'
                : 'border border-border-subtle bg-surface-white text-brand-cafe hover:bg-surface-card',
            )}
          >
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            alertas ({alerts.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('historico')}
            aria-pressed={activeTab === 'historico'}
            className={cn(
              'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill px-4 text-sm font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              activeTab === 'historico'
                ? 'bg-brand-terracota text-surface-white'
                : 'border border-border-subtle bg-surface-white text-brand-cafe hover:bg-surface-card',
            )}
          >
            <History className="h-4 w-4" aria-hidden="true" />
            histórico imutável
          </button>
        </nav>

        {canWrite && !formOpen && allItems.length > 0 && (
          <Button type="button" onClick={() => openMovementForm()}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            nova movimentação
          </Button>
        )}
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

      {loadError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-card border border-brand-terracota bg-brand-terracota/10 p-5 text-sm text-brand-cafe"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
          <p>
            {loadError instanceof Error
              ? loadError.message
              : 'não foi possível carregar os dados de estoque.'}
          </p>
        </div>
      )}

      {formOpen && canWrite && (
        <form
          onSubmit={handleFormSubmit}
          className="space-y-5 rounded-card border border-border-subtle bg-surface-white p-6 sm:p-8"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <SlidersHorizontal
                className="h-5 w-5 text-brand-terracota"
                aria-hidden="true"
              />
              <h2 className="font-display text-2xl font-light lowercase text-brand-cafe">
                registrar movimentação manual
              </h2>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="fechar formulário de movimentação"
              onClick={() => {
                setFormOpen(false);
                setConfirmingReduction(false);
              }}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
              <label
                htmlFor="inv-sku"
                className="block text-sm font-medium lowercase text-brand-cafe"
              >
                produto / variante (SKU)
              </label>
              <select
                id="inv-sku"
                required
                value={selectedProductId && selectedSku ? `${selectedProductId}::${selectedSku}` : ''}
                onChange={(event) => {
                  const [pId, sku] = event.target.value.split('::');
                  setSelectedProductId(pId ?? '');
                  setSelectedSku(sku ?? '');
                  setConfirmingReduction(false);
                }}
                className="flex min-h-11 w-full rounded-media border border-border-subtle bg-surface-white px-3 text-sm text-brand-cafe focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {allItems.map((item) => (
                  <option
                    key={`${item.productId}::${item.variantSku}`}
                    value={`${item.productId}::${item.variantSku}`}
                  >
                    {item.productName} ({item.colorLabel}
                    {item.kitSize ? ` · kit ${item.kitSize}` : ''}) — saldo:{' '}
                    {item.currentStock}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="inv-type"
                className="block text-sm font-medium lowercase text-brand-cafe"
              >
                tipo de movimentação
              </label>
              <select
                id="inv-type"
                value={movementType}
                onChange={(event) => {
                  setMovementType(event.target.value as ManualMovementType);
                  setConfirmingReduction(false);
                }}
                className="flex min-h-11 w-full rounded-media border border-border-subtle bg-surface-white px-3 text-sm lowercase text-brand-cafe focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {MANUAL_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="inv-qty"
                className="block text-sm font-medium lowercase text-brand-cafe"
              >
                {movementType === 'adjustment'
                  ? 'novo saldo real'
                  : 'quantidade'}
              </label>
              <Input
                id="inv-qty"
                type="number"
                required
                min={movementType === 'adjustment' ? 0 : 1}
                value={quantityText}
                onChange={(event) => {
                  setQuantityText(event.target.value);
                  setConfirmingReduction(false);
                }}
              />
            </div>
          </div>

          {selectedSkuItem && previewStock !== null && (
            <div className="rounded-media border border-border-subtle bg-surface-card p-4 text-sm text-brand-cafe">
              <p>
                saldo atual de <strong>{selectedSkuItem.variantSku}</strong>:{' '}
                <strong>{selectedSkuItem.currentStock}</strong> → saldo após
                registro:{' '}
                <strong
                  className={
                    previewStock < 0
                      ? 'text-brand-terracota'
                      : 'text-brand-cafe'
                  }
                >
                  {previewStock}
                </strong>
                {selectedSkuItem.reservedStock > 0 && (
                  <span className="text-brand-cafe-muted">
                    {' '}
                    ({selectedSkuItem.reservedStock} reservada(s))
                  </span>
                )}
              </p>
              <p className="mt-1 text-xs text-brand-cafe-muted">
                {
                  MANUAL_TYPE_OPTIONS.find((opt) => opt.value === movementType)
                    ?.helper
                }
              </p>
              {previewValidationError && (
                <p
                  role="alert"
                  className="mt-2 text-xs font-medium text-brand-terracota"
                >
                  {previewValidationError}
                </p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="inv-reason"
              className="block text-sm font-medium lowercase text-brand-cafe"
            >
              motivo (registrado na auditoria imutável)
            </label>
            <Input
              id="inv-reason"
              required
              minLength={3}
              maxLength={240}
              placeholder="ex.: reposição de produção da semana"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>

          {confirmingReduction && (
            <div
              role="alert"
              className="rounded-media border border-brand-terracota bg-brand-terracota/10 p-4 text-sm text-brand-cafe"
            >
              esta movimentação reduzirá o saldo disponível de{' '}
              <strong>{selectedSkuItem?.currentStock}</strong> para{' '}
              <strong>{previewStock}</strong>. clique em confirmar para gravar
              na trilha imutável.
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setFormOpen(false);
                setConfirmingReduction(false);
              }}
            >
              cancelar
            </Button>
            <Button
              type="submit"
              disabled={submitting || Boolean(previewValidationError)}
            >
              {submitting && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              {confirmingReduction
                ? 'confirmar redução de saldo'
                : 'registrar movimentação'}
            </Button>
          </div>
        </form>
      )}

      {isLoading && (
        <div
          aria-label="carregando estoque"
          className="space-y-3 rounded-card border border-border-subtle bg-surface-white p-6"
        >
          {[0, 1, 2, 3].map((index) => (
            <div
              key={index}
              className="flex flex-col gap-3 border-b border-border-subtle pb-3 last:border-b-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-2">
                <Skeleton className="h-5 w-52" />
                <Skeleton className="h-4 w-72 max-w-full" />
              </div>
              <Skeleton className="h-11 w-28 rounded-pill" />
            </div>
          ))}
        </div>
      )}

      {!isLoading && !loadError && (activeTab === 'saldo' || activeTab === 'alertas') && (
        <section className="space-y-4 rounded-card border border-border-subtle bg-surface-white p-6">
          {activeTab === 'saldo' && (
            <div className="relative max-w-md">
              <Search
                className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-brand-cafe-muted"
                aria-hidden="true"
              />
              <label htmlFor="inv-search" className="sr-only">
                buscar por peça, SKU ou cor
              </label>
              <Input
                id="inv-search"
                placeholder="buscar por peça, SKU ou cor..."
                className="pl-10"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
            </div>
          )}

          {(activeTab === 'saldo' ? filteredItems : alerts).length === 0 ? (
            <p className="rounded-media border border-border-subtle bg-surface-card p-5 text-sm text-brand-cafe-muted">
              {activeTab === 'alertas'
                ? 'nenhum alerta de ruptura ou estoque baixo no momento.'
                : 'nenhuma variante encontrada.'}
            </p>
          ) : (
            <div className="divide-y divide-border-subtle">
              {(activeTab === 'saldo' ? filteredItems : alerts).map((item) => (
                <div
                  key={`${item.productId}-${item.variantSku}`}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium lowercase text-brand-cafe">
                        {item.productName}
                      </p>
                      <Badge variant="areia">{item.variantSku}</Badge>
                      {!item.isProductActive && (
                        <Badge variant="outline">produto inativo</Badge>
                      )}
                      {item.alertLevel === 'out_of_stock' && (
                        <Badge variant="terracota">sem estoque</Badge>
                      )}
                      {item.alertLevel === 'low_stock' && (
                        <Badge variant="oliva">estoque baixo</Badge>
                      )}
                    </div>
                    <p className="text-xs text-brand-cafe-muted">
                      {item.categoryLabel} · cor: {item.colorLabel}
                      {item.kitSize ? ` · kit ${item.kitSize}` : ''} · venda:{' '}
                      {formatCurrencyBRL(item.price)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 sm:shrink-0">
                    <div className="text-sm text-brand-cafe">
                      <span className="font-bold">{item.currentStock}</span>{' '}
                      <span className="text-xs text-brand-cafe-muted">
                        disp.
                      </span>
                      {item.reservedStock > 0 && (
                        <span className="ml-2 text-xs text-brand-terracota">
                          ({item.reservedStock} res.)
                        </span>
                      )}
                    </div>

                    {canWrite && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openMovementForm(item)}
                      >
                        movimentar
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {!isLoading && !loadError && activeTab === 'historico' && (
        <section className="space-y-4 rounded-card border border-border-subtle bg-surface-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-brand-cafe-muted"
                aria-hidden="true"
              />
              <label htmlFor="inv-history-search" className="sr-only">
                buscar no histórico por peça, SKU, motivo ou responsável
              </label>
              <Input
                id="inv-history-search"
                placeholder="buscar SKU, peça ou motivo..."
                className="pl-10"
                value={historySearchTerm}
                onChange={(event) => setHistorySearchTerm(event.target.value)}
              />
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="inv-history-filter"
                className="text-xs lowercase text-brand-cafe-muted"
              >
                filtrar:
              </label>
              <select
                id="inv-history-filter"
                value={movementTypeFilter}
                onChange={(event) =>
                  setMovementTypeFilter(
                    event.target.value as StockMovementType | '',
                  )
                }
                className="min-h-11 rounded-media border border-border-subtle bg-surface-white px-3 text-sm lowercase text-brand-cafe focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">todos os tipos</option>
                {(
                  Object.keys(MOVEMENT_TYPE_LABELS) as StockMovementType[]
                ).map((typeKey) => (
                  <option key={typeKey} value={typeKey}>
                    {MOVEMENT_TYPE_LABELS[typeKey]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="text-xs text-brand-cafe-muted">
            registro auditável e somente-adição (nenhuma movimentação pode ser
            apagada ou alterada).
          </p>

          {movementsQuery.isLoading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : filteredMovements.length === 0 ? (
            <p className="rounded-media border border-border-subtle bg-surface-card p-5 text-sm text-brand-cafe-muted">
              {movements.length === 0
                ? 'nenhuma movimentação registrada ainda.'
                : 'nenhuma movimentação encontrada para este filtro.'}
            </p>
          ) : (
            <div className="divide-y divide-border-subtle">
              {filteredMovements.map((mov) => {
                const positive = mov.quantityDelta > 0;
                return (
                  <div
                    key={mov.id}
                    className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={positive ? 'oliva' : 'terracota'}>
                          {positive ? (
                            <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {MOVEMENT_TYPE_LABELS[mov.type]} (
                          {positive ? `+${mov.quantityDelta}` : mov.quantityDelta}
                          )
                        </Badge>
                        <span className="text-sm font-medium lowercase text-brand-cafe">
                          {mov.productName}
                        </span>
                        <Badge variant="areia">{mov.variantSku}</Badge>
                      </div>
                      <p className="text-xs text-brand-cafe-muted">
                        {mov.reason}
                        {mov.actorName ? ` · por ${mov.actorName}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 text-xs sm:shrink-0 sm:flex-col sm:items-end sm:gap-1">
                      <span className="font-medium text-brand-cafe">
                        {mov.previousStock} → {mov.newStock}
                      </span>
                      <span className="text-brand-cafe-muted">
                        {formatDateTimePt(mov.createdAt)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
