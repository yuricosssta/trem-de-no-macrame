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
  variantSku: string;
  name: string;
  colorLabel: string;
  kitSize?: number;
  quantity: number;
  unitPrice: number;
  unitCost: number;
}

export interface IOrder {
  id: string;
  customerId?: string;
  channel: OrderChannel;
  status: OrderStatus;
  fulfillmentMethod: FulfillmentMethod;
  paymentMethod: 'pix_manual' | 'future_gateway';
  items: IOrderItem[];
  totalAmount: number;
  reservedUntil?: string;
  isActive: boolean;
}
