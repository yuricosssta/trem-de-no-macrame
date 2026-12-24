import type { UserAddress } from '@/features/auth/types/auth.types';

export type OrderStatus =
  | 'awaiting_payment'
  | 'paid'
  | 'preparing'
  | 'ready_for_pickup'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type OrderChannel = 'storefront' | 'manual_admin';
export type FulfillmentMethod =
  | 'pickup_lafaiete'
  | 'pickup_congonhas'
  | 'shipping';

export interface OrderItem {
  productId: string;
  productSlug: string;
  variantSku: string;
  name: string;
  colorLabel: string;
  kitSize?: number;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface AdminOrderItem extends OrderItem {
  unitCost: number;
}

export interface Order {
  id: string;
  code: string;
  customerId?: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  shippingAddress?: UserAddress;
  channel: OrderChannel;
  status: OrderStatus;
  fulfillmentMethod: FulfillmentMethod;
  paymentMethod: 'pix_manual' | 'future_gateway';
  paymentReference?: string;
  paymentInstructions?: string;
  items: OrderItem[];
  subtotalAmount: number;
  discountAmount: number;
  totalAmount: number;
  notes?: string;
  reservedUntil?: string;
  paidAt?: string;
  cancelledAt?: string;
  cancelReason?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOrder extends Omit<Order, 'items'> {
  items: AdminOrderItem[];
  customerCpf?: string;
  estimatedCost: number;
  estimatedMargin: number;
  createdById?: string;
  createdByName?: string;
}

export interface AdminOrdersSummary {
  totalOrders: number;
  awaitingPaymentCount: number;
  overdueReservationsCount: number;
  paidOrdersCount: number;
  confirmedRevenue: number;
  estimatedMargin: number;
}

export interface AdminOrdersResponse {
  items: AdminOrder[];
  summary: AdminOrdersSummary;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  awaiting_payment: 'aguardando Pix',
  paid: 'pago',
  preparing: 'em preparo',
  ready_for_pickup: 'pronto p/ retirada',
  shipped: 'enviado',
  delivered: 'entregue',
  cancelled: 'cancelado',
};

export const FULFILLMENT_LABELS: Record<FulfillmentMethod, string> = {
  pickup_lafaiete: 'retirada em Conselheiro Lafaiete',
  pickup_congonhas: 'retirada em Congonhas',
  shipping: 'envio p/ todo o Brasil',
};
