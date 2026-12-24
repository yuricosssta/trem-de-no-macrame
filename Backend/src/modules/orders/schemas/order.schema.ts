import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { ISoftDeletable } from 'src/common/interfaces/base-repository.interface';
import {
  FulfillmentMethod,
  IAdminOrderItem,
  OrderChannel,
  OrderStatus,
} from 'src/modules/orders/interfaces/order.interface';

@Schema({ _id: false })
class OrderItemSubdocument {
  @Prop({ required: true })
  productId!: string;

  @Prop({ required: true })
  productSlug!: string;

  @Prop({ required: true })
  variantSku!: string;

  @Prop({ required: true })
  name!: string;

  @Prop({ required: true })
  colorLabel!: string;

  @Prop({ required: false })
  kitSize?: number;

  @Prop({ required: true })
  quantity!: number;

  @Prop({ required: true })
  unitPrice!: number;

  @Prop({ required: true, default: 0 })
  unitCost!: number;

  @Prop({ required: true })
  lineTotal!: number;
}

@Schema({ collection: 'orders', timestamps: true })
export class OrderEntity extends Document implements ISoftDeletable {
  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  code!: string;

  @Prop({ required: false, index: true })
  customerId?: string;

  @Prop({ required: true, trim: true })
  customerName!: string;

  @Prop({ required: false, lowercase: true, trim: true })
  customerEmail?: string;

  @Prop({ required: false, trim: true })
  customerPhone?: string;

  @Prop({ type: String, default: null })
  customerPhoneEncrypted?: string | null;

  @Prop({ type: String, default: null })
  customerCpfEncrypted?: string | null;

  @Prop({ type: String, default: null })
  shippingAddressEncrypted?: string | null;

  @Prop({
    required: true,
    enum: ['storefront', 'manual_admin'],
    index: true,
  })
  channel!: OrderChannel;

  @Prop({
    required: true,
    enum: [
      'awaiting_payment',
      'paid',
      'preparing',
      'ready_for_pickup',
      'shipped',
      'delivered',
      'cancelled',
    ],
    default: 'awaiting_payment',
    index: true,
  })
  status!: OrderStatus;

  @Prop({
    required: true,
    enum: ['pickup_lafaiete', 'pickup_congonhas', 'shipping'],
  })
  fulfillmentMethod!: FulfillmentMethod;

  @Prop({
    required: true,
    enum: ['pix_manual', 'future_gateway'],
    default: 'pix_manual',
  })
  paymentMethod!: 'pix_manual' | 'future_gateway';

  @Prop({ required: false })
  paymentReference?: string;

  @Prop({ required: false })
  paymentInstructions?: string;

  @Prop({ type: [OrderItemSubdocument], required: true })
  items!: IAdminOrderItem[];

  @Prop({ required: true })
  subtotalAmount!: number;

  @Prop({ required: true, default: 0 })
  discountAmount!: number;

  @Prop({ required: true })
  totalAmount!: number;

  @Prop({ required: true, default: 0 })
  estimatedCost!: number;

  @Prop({ required: true, default: 0 })
  estimatedMargin!: number;

  @Prop({ required: false, trim: true })
  notes?: string;

  @Prop({ required: false, index: true })
  reservedUntil?: Date;

  @Prop({ required: false })
  paidAt?: Date;

  @Prop({ required: false })
  cancelledAt?: Date;

  @Prop({ required: false })
  cancelReason?: string;

  @Prop({ required: false })
  createdById?: string;

  @Prop({ required: false })
  createdByName?: string;

  @Prop({ required: true, default: true })
  isActive!: boolean;

  createdAt!: Date;
  updatedAt!: Date;
}

export const OrderSchema = SchemaFactory.createForClass(OrderEntity);
