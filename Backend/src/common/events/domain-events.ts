export const DOMAIN_EVENTS = {
  ORDER_CREATED: 'order.created',
  ORDER_PAID: 'order.paid',
  ORDER_CANCELLED: 'order.cancelled',
  STOCK_DEDUCTED: 'stock.deducted',
  FINANCE_ENTRY_RECORDED: 'finance.entry.recorded',
  USER_INVITED: 'user.invited',
} as const;

export type DomainEventName = (typeof DOMAIN_EVENTS)[keyof typeof DOMAIN_EVENTS];

export interface IOrderEventItem {
  productId: string;
  variantSku: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
}

export interface IOrderCreatedEvent {
  orderId: string;
  orderCode: string;
  channel: 'storefront' | 'manual_admin';
  totalAmount: number;
  items: IOrderEventItem[];
  reservedUntil?: string;
  createdAt: string;
}

export interface IOrderPaidEvent {
  orderId: string;
  channel: 'storefront' | 'manual_admin';
  paymentMethod: 'pix_manual' | 'future_gateway';
  totalAmount: number;
  items: IOrderEventItem[];
  paidAt: string;
}

export interface IOrderCancelledEvent {
  orderId: string;
  reason: string;
  items: Array<{
    productId: string;
    variantSku: string;
    quantity: number;
  }>;
  cancelledAt: string;
}

export interface IStockDeductedEvent {
  orderId: string;
  deductedItems: Array<{
    productId: string;
    variantSku: string;
    quantity: number;
  }>;
  occurredAt: string;
}

export interface IFinanceEntryRecordedEvent {
  orderId: string;
  grossRevenue: number;
  estimatedCost: number;
  netMargin: number;
  recordedAt: string;
}

export interface IUserInvitedEvent {
  userId: string;
  email: string;
  role: 'ADMIN' | 'CATALOG' | 'SALES' | 'FINANCE';
  invitedBy: string;
  promotedFromCustomer: boolean;
  occurredAt: string;
}
