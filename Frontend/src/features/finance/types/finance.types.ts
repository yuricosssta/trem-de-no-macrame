export type FinanceEntryType = 'revenue' | 'expense';
export type FinanceEntryCategory =
  | 'order_sale'
  | 'materials'
  | 'packaging'
  | 'shipping'
  | 'marketing'
  | 'fees'
  | 'other_revenue'
  | 'other_expense';
export type FinanceEntrySource = 'order_event' | 'manual';

export interface FinanceEntry {
  id: string;
  type: FinanceEntryType;
  category: FinanceEntryCategory;
  source: FinanceEntrySource;
  description: string;
  grossAmount: number;
  estimatedCost: number;
  feeAmount: number;
  netAmount: number;
  orderId?: string;
  occurredAt: string;
  notes?: string;
  createdById?: string;
  createdByName?: string;
  cancelledReason?: string;
  cancelledAt?: string;
  isActive: boolean;
  createdAt: string;
}

export interface FinanceCategoryBreakdown {
  category: FinanceEntryCategory;
  type: FinanceEntryType;
  totalAmount: number;
  count: number;
}

export interface FinanceSummary {
  grossRevenue: number;
  estimatedProductCost: number;
  totalFees: number;
  operatingExpenses: number;
  netProfit: number;
  profitMarginPercent: number;
  entryCount: number;
}

export interface FinanceOverviewResponse {
  summary: FinanceSummary;
  breakdownByCategory: FinanceCategoryBreakdown[];
  items: FinanceEntry[];
}

export const FINANCE_CATEGORY_LABELS: Record<FinanceEntryCategory, string> = {
  order_sale: 'vendas de pedidos',
  materials: 'materiais / barbantes',
  packaging: 'embalagens',
  shipping: 'fretes & envios',
  marketing: 'divulgação / feira',
  fees: 'taxas',
  other_revenue: 'outras receitas',
  other_expense: 'outras despesas',
};

export const EXPENSE_CATEGORIES: FinanceEntryCategory[] = [
  'materials',
  'packaging',
  'shipping',
  'marketing',
  'fees',
  'other_expense',
];

export const REVENUE_CATEGORIES: FinanceEntryCategory[] = [
  'other_revenue',
  'order_sale',
];
