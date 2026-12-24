import type { IUserAddress } from 'src/modules/auth/interfaces/auth.interface';

export const ORDERS_REPOSITORY = Symbol('ORDERS_REPOSITORY');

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

export interface IOrderItem {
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

export interface IAdminOrderItem extends IOrderItem {
  unitCost: number;
}

export interface IOrder {
  id: string;
  code: string;
  customerId?: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  shippingAddress?: IUserAddress;
  channel: OrderChannel;
  status: OrderStatus;
  fulfillmentMethod: FulfillmentMethod;
  paymentMethod: 'pix_manual' | 'future_gateway';
  paymentReference?: string;
  paymentInstructions?: string;
  items: IOrderItem[];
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

export interface IAdminOrder extends Omit<IOrder, 'items'> {
  items: IAdminOrderItem[];
  customerCpf?: string;
  estimatedCost: number;
  estimatedMargin: number;
  createdById?: string;
  createdByName?: string;
}

export interface IAdminOrdersSummary {
  totalOrders: number;
  awaitingPaymentCount: number;
  overdueReservationsCount: number;
  paidOrdersCount: number;
  confirmedRevenue: number;
  estimatedMargin: number;
}

export interface IAdminOrdersResponse {
  items: IAdminOrder[];
  summary: IAdminOrdersSummary;
}

export interface IOrderAdminQuery {
  status?: OrderStatus;
  channel?: OrderChannel;
  limit?: number;
}

export interface ICreateOrderRecord {
  code: string;
  customerId?: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  customerCpf?: string;
  shippingAddress?: IUserAddress;
  channel: OrderChannel;
  status: OrderStatus;
  fulfillmentMethod: FulfillmentMethod;
  paymentMethod: 'pix_manual' | 'future_gateway';
  paymentReference?: string;
  paymentInstructions?: string;
  items: IAdminOrderItem[];
  subtotalAmount: number;
  discountAmount: number;
  totalAmount: number;
  estimatedCost: number;
  estimatedMargin: number;
  notes?: string;
  reservedUntil?: Date;
  paidAt?: Date;
  createdById?: string;
  createdByName?: string;
}

export interface IUpdateOrderRecord {
  status?: OrderStatus;
  paymentReference?: string;
  paymentInstructions?: string;
  paidAt?: Date;
  cancelledAt?: Date;
  cancelReason?: string;
}

export interface IOrdersRepository {
  createOrder(input: ICreateOrderRecord): Promise<IAdminOrder>;
  findPublicById(id: string): Promise<IOrder | null>;
  findAdminById(id: string): Promise<IAdminOrder | null>;
  findByCustomerId(customerId: string): Promise<IOrder[]>;
  findAllAdmin(query: IOrderAdminQuery): Promise<IAdminOrder[]>;
  findExpiredReservations(now: Date): Promise<IAdminOrder[]>;
  updateOrder(id: string, input: IUpdateOrderRecord): Promise<IAdminOrder>;
}
