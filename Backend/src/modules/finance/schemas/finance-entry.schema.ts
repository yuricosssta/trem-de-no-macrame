import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { ISoftDeletable } from 'src/common/interfaces/base-repository.interface';
import {
  FinanceEntryCategory,
  FinanceEntrySource,
  FinanceEntryType,
} from 'src/modules/finance/interfaces/finance.interface';

@Schema({ collection: 'finance_entries', timestamps: true })
export class FinanceEntryEntity extends Document implements ISoftDeletable {
  @Prop({ required: true, enum: ['revenue', 'expense'], index: true })
  type!: FinanceEntryType;

  @Prop({
    required: true,
    enum: [
      'order_sale',
      'materials',
      'packaging',
      'shipping',
      'marketing',
      'fees',
      'other_revenue',
      'other_expense',
    ],
    index: true,
  })
  category!: FinanceEntryCategory;

  @Prop({ required: true, enum: ['order_event', 'manual'], index: true })
  source!: FinanceEntrySource;

  @Prop({ required: true, trim: true })
  description!: string;

  @Prop({ required: true })
  grossAmount!: number;

  @Prop({ required: true, default: 0 })
  estimatedCost!: number;

  @Prop({ required: true, default: 0 })
  feeAmount!: number;

  @Prop({ required: true })
  netAmount!: number;

  @Prop({ required: false, index: true })
  orderId?: string;

  @Prop({ required: true, index: true })
  occurredAt!: Date;

  @Prop({ required: false, trim: true })
  notes?: string;

  @Prop({ required: false })
  createdById?: string;

  @Prop({ required: false })
  createdByName?: string;

  @Prop({ required: false })
  cancelledReason?: string;

  @Prop({ required: false })
  cancelledAt?: Date;

  @Prop({ required: true, default: true, index: true })
  isActive!: boolean;

  createdAt!: Date;
  updatedAt!: Date;
}

export const FinanceEntrySchema =
  SchemaFactory.createForClass(FinanceEntryEntity);
