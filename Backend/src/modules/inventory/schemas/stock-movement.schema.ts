import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { ISoftDeletable } from 'src/common/interfaces/base-repository.interface';
import { StockMovementType } from 'src/modules/inventory/interfaces/inventory.interface';

@Schema({ collection: 'stock_movements', timestamps: true })
export class StockMovementEntity extends Document implements ISoftDeletable {
  @Prop({ required: true, index: true })
  productId!: string;

  @Prop({ required: true })
  productName!: string;

  @Prop({ required: true })
  productSlug!: string;

  @Prop({ required: true, index: true, uppercase: true, trim: true })
  variantSku!: string;

  @Prop({ required: true })
  colorLabel!: string;

  @Prop({ required: false })
  kitSize?: number;

  @Prop({
    required: true,
    enum: [
      'inbound',
      'manual_out',
      'adjustment',
      'reservation',
      'release',
      'sale_deduction',
    ],
    index: true,
  })
  type!: StockMovementType;

  @Prop({ required: true })
  quantityDelta!: number;

  @Prop({ required: true })
  previousStock!: number;

  @Prop({ required: true })
  newStock!: number;

  @Prop({ required: true, trim: true })
  reason!: string;

  @Prop({ required: false, index: true })
  orderId?: string;

  @Prop({ required: false })
  actorId?: string;

  @Prop({ required: false })
  actorName?: string;

  @Prop({ required: true, default: true })
  isActive!: boolean;

  createdAt!: Date;
  updatedAt!: Date;
}

export const StockMovementSchema =
  SchemaFactory.createForClass(StockMovementEntity);
