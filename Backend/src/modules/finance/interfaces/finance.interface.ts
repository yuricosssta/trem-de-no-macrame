export const FINANCE_REPOSITORY = Symbol('FINANCE_REPOSITORY');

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

export interface IFinanceEntry {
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

export interface ICreateFinanceEntryRecord {
  type: FinanceEntryType;
  category: FinanceEntryCategory;
  source: FinanceEntrySource;
  description: string;
  grossAmount: number;
  estimatedCost: number;
  feeAmount: number;
  netAmount: number;
  orderId?: string;
  occurredAt: Date;
  notes?: string;
  createdById?: string;
  createdByName?: string;
}

export interface IFinanceQuery {
  from?: string;
  to?: string;
  type?: FinanceEntryType;
  category?: FinanceEntryCategory;
  limit?: number;
}

export interface IFinanceCategoryBreakdown {
  category: FinanceEntryCategory;
  type: FinanceEntryType;
  totalAmount: number;
  count: number;
}

export interface IFinanceSummary {
  grossRevenue: number;
  estimatedProductCost: number;
  totalFees: number;
  operatingExpenses: number;
  netProfit: number;
  profitMarginPercent: number;
  entryCount: number;
}

export interface IFinanceOverviewResponse {
  summary: IFinanceSummary;
  breakdownByCategory: IFinanceCategoryBreakdown[];
  items: IFinanceEntry[];
}

export interface IFinanceRepository {
  createEntry(input: ICreateFinanceEntryRecord): Promise<IFinanceEntry>;
  findEntryById(id: string): Promise<IFinanceEntry | null>;
  findByOrderId(orderId: string): Promise<IFinanceEntry | null>;
  findEntries(query: IFinanceQuery): Promise<IFinanceEntry[]>;
  softCancel(id: string, reason: string): Promise<IFinanceEntry>;
}
