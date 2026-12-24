'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  PieChart,
  Plus,
  RotateCcw,
  Wallet,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { adminFinanceOverviewQueryOptions } from '@/features/finance/queries/finance.queries';
import {
  EXPENSE_CATEGORIES,
  FINANCE_CATEGORY_LABELS,
  type FinanceEntry,
  type FinanceEntryCategory,
  type FinanceEntryType,
} from '@/features/finance/types/finance.types';
import { cn, formatCurrencyBRL } from '@/lib/utils';

type FinanceTab = 'lancamentos' | 'categorias' | 'novo';

function formatDatePt(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function getIsoDateDaysAgo(daysAgo: number): string {
  const date = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 10);
}

function getMonthStartIso(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}-01`;
}

interface AdminFinanceManagerProps {
  canWrite: boolean;
}

export function AdminFinanceManager({ canWrite }: AdminFinanceManagerProps) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<FinanceTab>('lancamentos');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [typeFilter, setTypeFilter] = useState<FinanceEntryType | ''>('');
  const [todayIso] = useState(() => new Date().toISOString().slice(0, 10));

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Estado novo lançamento manual
  const [entryType, setEntryType] = useState<FinanceEntryType>('expense');
  const [category, setCategory] = useState<FinanceEntryCategory>('materials');
  const [description, setDescription] = useState('');
  const [grossAmountText, setGrossAmountText] = useState('');
  const [feeAmountText, setFeeAmountText] = useState('0');
  const [occurredAt, setOccurredAt] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const invalidDateRange = Boolean(fromDate && toDate && fromDate > toDate);

  const overviewQuery = useQuery(
    adminFinanceOverviewQueryOptions({
      from: !invalidDateRange && fromDate ? fromDate : undefined,
      to: !invalidDateRange && toDate ? toDate : undefined,
      type: typeFilter || undefined,
    }),
  );

  const summary = overviewQuery.data?.summary;
  const breakdown = overviewQuery.data?.breakdownByCategory ?? [];
  const maxBucketAmount = Math.max(
    ...breakdown.map((bucket) => bucket.totalAmount),
    1,
  );
  const entries = overviewQuery.data?.items ?? [];

  const availableCategories: FinanceEntryCategory[] =
    entryType === 'revenue' ? ['other_revenue'] : EXPENSE_CATEGORIES;

  const grossNum = Number(grossAmountText.replace(',', '.')) || 0;
  const feeNum =
    entryType === 'revenue' ? Number(feeAmountText.replace(',', '.')) || 0 : 0;
  const formValidationError =
    grossAmountText.trim().length > 0 && grossNum <= 0
      ? 'o valor precisa ser maior que zero.'
      : entryType === 'revenue' && feeNum >= grossNum && grossNum > 0
        ? 'a taxa deve ser menor que o valor bruto da receita.'
        : null;

  async function invalidateFinance() {
    await queryClient.invalidateQueries({ queryKey: ['admin', 'finance'] });
  }

  async function handleCreateEntry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    if (grossNum <= 0 || formValidationError) {
      setFeedback({
        type: 'error',
        text: formValidationError ?? 'informe um valor maior que zero.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/admin/finance/entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: entryType,
          category,
          description: description.trim(),
          grossAmount: grossNum,
          feeAmount: feeNum,
          occurredAt: occurredAt || undefined,
          notes: notes.trim() || undefined,
        }),
      });
      const body = (await response.json()) as {
        entry?: FinanceEntry;
        message?: string;
      };
      if (!response.ok || !body.entry) {
        setFeedback({
          type: 'error',
          text: body.message ?? 'não foi possível registrar o lançamento.',
        });
        return;
      }

      setDescription('');
      setGrossAmountText('');
      setFeeAmountText('0');
      setNotes('');
      await invalidateFinance();
      setActiveTab('lancamentos');
      setFeedback({
        type: 'success',
        text: `lançamento "${body.entry.description}" registrado (${formatCurrencyBRL(body.entry.grossAmount)}).`,
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelEntry(entry: FinanceEntry) {
    setFeedback(null);
    setBusyId(entry.id);
    try {
      const response = await fetch(
        `/api/admin/finance/entries/${entry.id}/cancel`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: 'Estornado manualmente no painel' }),
        },
      );
      const body = (await response.json()) as { message?: string };
      if (!response.ok) {
        setFeedback({
          type: 'error',
          text: body.message ?? 'não foi possível estornar o lançamento.',
        });
        return;
      }
      setConfirmCancelId(null);
      await invalidateFinance();
      setFeedback({
        type: 'success',
        text: `lançamento "${entry.description}" estornado com segurança (soft delete).`,
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {summary && (
        <section
          aria-label="resumo financeiro"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="space-y-1 rounded-card border border-border-subtle bg-surface-white p-5">
            <p className="text-xs lowercase text-brand-cafe-muted">
              receita bruta
            </p>
            <p className="font-display text-2xl font-bold text-brand-cafe">
              {formatCurrencyBRL(summary.grossRevenue)}
            </p>
            <p className="text-xs text-brand-cafe-muted">
              {summary.entryCount} lançamento(s) no período
            </p>
          </div>

          <div className="space-y-1 rounded-card border border-border-subtle bg-surface-white p-5">
            <p className="text-xs lowercase text-brand-cafe-muted">
              custos &amp; despesas
            </p>
            <p className="font-display text-2xl font-bold text-brand-terracota">
              {formatCurrencyBRL(
                summary.estimatedProductCost + summary.operatingExpenses,
              )}
            </p>
            <p className="text-xs text-brand-cafe-muted">
              peças: {formatCurrencyBRL(summary.estimatedProductCost)} · desp.:{' '}
              {formatCurrencyBRL(summary.operatingExpenses)}
            </p>
          </div>

          <div className="space-y-1 rounded-card border border-border-subtle bg-surface-white p-5">
            <p className="text-xs lowercase text-brand-cafe-muted">
              lucro líquido estimado
            </p>
            <p
              className={cn(
                'font-display text-2xl font-bold',
                summary.netProfit < 0
                  ? 'text-brand-terracota'
                  : 'text-brand-cafe',
              )}
            >
              {formatCurrencyBRL(summary.netProfit)}
            </p>
            <p className="text-xs text-brand-cafe-muted">
              taxas: {formatCurrencyBRL(summary.totalFees)}
            </p>
          </div>

          <div className="space-y-1 rounded-card border border-border-subtle bg-surface-white p-5">
            <p className="text-xs lowercase text-brand-cafe-muted">
              margem líquida
            </p>
            <p className="font-display text-3xl font-light text-brand-cafe">
              {summary.profitMarginPercent.toFixed(1)}%
            </p>
            <p className="text-xs text-brand-cafe-muted">sobre receita bruta</p>
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
        <nav aria-label="visões do financeiro" className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('lancamentos')}
            aria-pressed={activeTab === 'lancamentos'}
            className={cn(
              'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill px-4 text-sm font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              activeTab === 'lancamentos'
                ? 'bg-brand-terracota text-surface-white'
                : 'border border-border-subtle bg-surface-white text-brand-cafe hover:bg-surface-card',
            )}
          >
            <Wallet className="h-4 w-4" aria-hidden="true" />
            lançamentos ({entries.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('categorias')}
            aria-pressed={activeTab === 'categorias'}
            className={cn(
              'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill px-4 text-sm font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              activeTab === 'categorias'
                ? 'bg-brand-terracota text-surface-white'
                : 'border border-border-subtle bg-surface-white text-brand-cafe hover:bg-surface-card',
            )}
          >
            <PieChart className="h-4 w-4" aria-hidden="true" />
            por categoria
          </button>

          {canWrite && (
            <button
              type="button"
              onClick={() => setActiveTab('novo')}
              aria-pressed={activeTab === 'novo'}
              className={cn(
                'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill px-4 text-sm font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                activeTab === 'novo'
                  ? 'bg-brand-terracota text-surface-white'
                  : 'border border-border-subtle bg-surface-white text-brand-cafe hover:bg-surface-card',
              )}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              novo lançamento
            </button>
          )}
        </nav>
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

      {(activeTab === 'lancamentos' || activeTab === 'categorias') && (
        <section className="space-y-4 rounded-card border border-border-subtle bg-surface-white p-6">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <label
                htmlFor="fin-from"
                className="block text-xs lowercase text-brand-cafe-muted"
              >
                de
              </label>
              <Input
                id="fin-from"
                type="date"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="fin-to"
                className="block text-xs lowercase text-brand-cafe-muted"
              >
                até
              </label>
              <Input
                id="fin-to"
                type="date"
                value={toDate}
                onChange={(event) => setToDate(event.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="fin-type-filter"
                className="block text-xs lowercase text-brand-cafe-muted"
              >
                tipo
              </label>
              <select
                id="fin-type-filter"
                value={typeFilter}
                onChange={(event) =>
                  setTypeFilter(event.target.value as FinanceEntryType | '')
                }
                className="min-h-11 rounded-media border border-border-subtle bg-surface-white px-3 text-sm lowercase text-brand-cafe focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">todos</option>
                <option value="revenue">receitas</option>
                <option value="expense">despesas</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setFromDate(getMonthStartIso());
                  setToDate(todayIso);
                }}
              >
                mês atual
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setFromDate(getIsoDateDaysAgo(30));
                  setToDate(todayIso);
                }}
              >
                30 dias
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                  setTypeFilter('');
                }}
              >
                tudo
              </Button>
            </div>
          </div>

          {invalidDateRange && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-media border border-brand-terracota bg-brand-terracota/10 p-3 text-xs font-medium text-brand-cafe"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota"
                aria-hidden="true"
              />
              <span>
                a data inicial deve ser anterior ou igual à data final.
              </span>
            </div>
          )}

          {overviewQuery.isLoading ? (
            <div className="space-y-3 pt-2">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : overviewQuery.error ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-media border border-brand-terracota bg-brand-terracota/10 p-4 text-sm text-brand-cafe"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
              <p>
                {overviewQuery.error instanceof Error
                  ? overviewQuery.error.message
                  : 'erro ao carregar lançamentos financeiros.'}
              </p>
            </div>
          ) : activeTab === 'lancamentos' ? (
            entries.length === 0 ? (
              <p className="rounded-media border border-border-subtle bg-surface-card p-5 text-sm text-brand-cafe-muted">
                nenhum lançamento encontrado neste período.
              </p>
            ) : (
              <div className="divide-y divide-border-subtle">
                {entries.map((entry) => {
                  const isRevenue = entry.type === 'revenue';
                  const isBusy = busyId === entry.id;
                  return (
                    <div
                      key={entry.id}
                      className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={isRevenue ? 'oliva' : 'terracota'}>
                            {isRevenue ? (
                              <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {FINANCE_CATEGORY_LABELS[entry.category]}
                          </Badge>
                          <span className="font-medium text-brand-cafe">
                            {entry.description}
                          </span>
                          {entry.source === 'order_event' && (
                            <Badge variant="areia">automático</Badge>
                          )}
                        </div>
                        <p className="text-xs text-brand-cafe-muted">
                          {formatDatePt(entry.occurredAt)}
                          {entry.createdByName
                            ? ` · por ${entry.createdByName}`
                            : ''}
                          {entry.notes ? ` · ${entry.notes}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 sm:shrink-0">
                        <div className="text-right">
                          <p
                            className={cn(
                              'font-bold',
                              isRevenue
                                ? 'text-brand-cafe'
                                : 'text-brand-terracota',
                            )}
                          >
                            {isRevenue ? '+' : '−'}{' '}
                            {formatCurrencyBRL(entry.grossAmount)}
                          </p>
                          {isRevenue && entry.estimatedCost > 0 && (
                            <p className="text-[11px] text-brand-cafe-muted">
                              custo: {formatCurrencyBRL(entry.estimatedCost)} ·
                              líq.: {formatCurrencyBRL(entry.netAmount)}
                            </p>
                          )}
                        </div>

                        {canWrite &&
                          entry.source === 'manual' &&
                          (confirmCancelId === entry.id ? (
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="outlineAccent"
                                disabled={isBusy}
                                onClick={() => void handleCancelEntry(entry)}
                              >
                                {isBusy && (
                                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                )}
                                confirmar
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setConfirmCancelId(null)}
                              >
                                voltar
                              </Button>
                            </div>
                          ) : (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmCancelId(entry.id)}
                            >
                              <RotateCcw className="h-4 w-4" aria-hidden="true" />
                              estornar
                            </Button>
                          ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : breakdown.length === 0 ? (
            <p className="rounded-media border border-border-subtle bg-surface-card p-5 text-sm text-brand-cafe-muted">
              sem dados por categoria neste período.
            </p>
          ) : (
            <div className="divide-y divide-border-subtle">
              {breakdown.map((bucket) => {
                const percent = Math.max(
                  4,
                  Math.round((bucket.totalAmount / maxBucketAmount) * 100),
                );
                return (
                  <div key={bucket.category} className="space-y-2 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            bucket.type === 'revenue' ? 'oliva' : 'terracota'
                          }
                        >
                          {bucket.type === 'revenue' ? 'receita' : 'despesa'}
                        </Badge>
                        <span className="font-medium lowercase text-brand-cafe">
                          {FINANCE_CATEGORY_LABELS[bucket.category]}
                        </span>
                        <span className="text-xs text-brand-cafe-muted">
                          ({bucket.count} lançamento(s))
                        </span>
                      </div>
                      <p className="font-bold text-brand-cafe">
                        {formatCurrencyBRL(bucket.totalAmount)}
                      </p>
                    </div>
                    <div
                      aria-hidden="true"
                      className="h-2 w-full overflow-hidden rounded-pill bg-surface-card"
                    >
                      <div
                        className={cn(
                          'h-full rounded-pill transition-all',
                          bucket.type === 'revenue'
                            ? 'bg-brand-oliva'
                            : 'bg-brand-terracota',
                        )}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {canWrite && activeTab === 'novo' && (
        <form
          onSubmit={handleCreateEntry}
          className="space-y-5 rounded-card border border-border-subtle bg-surface-white p-6 sm:p-8"
        >
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-light lowercase text-brand-cafe">
              registrar lançamento manual
            </h2>
            <p className="text-sm text-brand-cafe-muted">
              registre compras de barbantes, argolas, embalagens, fretes, taxas
              ou receitas extras. para vendas de peças (com baixa automática de
              estoque), use{' '}
              <Link
                href="/admin/pedidos?aba=nova-venda"
                className="font-medium text-brand-terracota underline underline-offset-4 hover:text-brand-terracota-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                vendas manuais
              </Link>
              .
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="fin-new-type"
                className="block text-sm font-medium lowercase text-brand-cafe"
              >
                tipo
              </label>
              <select
                id="fin-new-type"
                value={entryType}
                onChange={(event) => {
                  const next = event.target.value as FinanceEntryType;
                  setEntryType(next);
                  setCategory(
                    next === 'revenue' ? 'other_revenue' : 'materials',
                  );
                }}
                className="flex min-h-11 w-full rounded-media border border-border-subtle bg-surface-white px-3 text-sm lowercase text-brand-cafe"
              >
                <option value="expense">despesa / custo</option>
                <option value="revenue">receita extra</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="fin-new-category"
                className="block text-sm font-medium lowercase text-brand-cafe"
              >
                categoria
              </label>
              <select
                id="fin-new-category"
                value={category}
                onChange={(event) =>
                  setCategory(event.target.value as FinanceEntryCategory)
                }
                className="flex min-h-11 w-full rounded-media border border-border-subtle bg-surface-white px-3 text-sm lowercase text-brand-cafe"
              >
                {availableCategories.map((key) => (
                  <option key={key} value={key}>
                    {FINANCE_CATEGORY_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="fin-new-date"
                className="block text-sm font-medium lowercase text-brand-cafe"
              >
                data
              </label>
              <Input
                id="fin-new-date"
                type="date"
                value={occurredAt}
                onChange={(event) => setOccurredAt(event.target.value)}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="fin-new-description"
                className="block text-sm font-medium lowercase text-brand-cafe"
              >
                descrição
              </label>
              <Input
                id="fin-new-description"
                required
                minLength={3}
                placeholder="ex.: compra de 4 rolos de barbante cru 24 fios"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="fin-new-amount"
                className="block text-sm font-medium lowercase text-brand-cafe"
              >
                valor (R$)
              </label>
              <Input
                id="fin-new-amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="0,00"
                value={grossAmountText}
                onChange={(event) => setGrossAmountText(event.target.value)}
              />
            </div>

            {entryType === 'revenue' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="fin-new-fee"
                  className="block text-sm font-medium lowercase text-brand-cafe"
                >
                  taxa descontada (R$)
                </label>
                <Input
                  id="fin-new-fee"
                  type="number"
                  step="0.01"
                  min="0"
                  value={feeAmountText}
                  onChange={(event) => setFeeAmountText(event.target.value)}
                />
              </div>
            )}

            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
              <label
                htmlFor="fin-new-notes"
                className="block text-sm font-medium lowercase text-brand-cafe"
              >
                observações (opcional)
              </label>
              <Input
                id="fin-new-notes"
                placeholder="fornecedor, nota ou referência"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </div>
          </div>

          {formValidationError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-media border border-brand-terracota bg-brand-terracota/10 p-3 text-xs font-medium text-brand-cafe"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
              <span>{formValidationError}</span>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setActiveTab('lancamentos')}
            >
              cancelar
            </Button>
            <Button
              type="submit"
              disabled={submitting || Boolean(formValidationError)}
            >
              {submitting && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              registrar lançamento
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
