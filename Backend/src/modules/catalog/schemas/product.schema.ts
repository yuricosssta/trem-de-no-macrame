import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import {
  ICatalogSwatch,
  ICatalogVariant,
  ProductVariationType,
} from 'src/modules/catalog/interfaces/catalog.interface';

@Schema({ _id: false })
class ProductSwatchSubdocument {
  @Prop({ required: true })
  key!: string;

  @Prop({ required: true })
  label!: string;
}

@Schema({ _id: false })
class ProductVariantSubdocument {
  @Prop({ required: true })
  sku!: string;

  @Prop({ required: true })
  colorKey!: string;

  @Prop({ required: true })
  colorLabel!: string;

  @Prop({ required: false })
  kitSize?: number;

  @Prop({ required: true })
  price!: number;

  @Prop({ required: true, default: 0 })
  currentStock!: number;

  @Prop({ required: true, default: true })
  isAvailable!: boolean;
}

@Schema({ collection: 'products', timestamps: true })
export class ProductEntity extends Document {
  @Prop({ required: true, unique: true })
  slug!: string;

  @Prop({ required: true, enum: ['decoracao', 'mesa-posta', 'bolsas'] })
  categorySlug!: 'decoracao' | 'mesa-posta' | 'bolsas';

  @Prop({ required: true })
  categoryLabel!: string;

  @Prop({ required: true })
  typeLabel!: string;

  @Prop({ required: true })
  name!: string;

  @Prop({ required: true })
  subtitle!: string;

  @Prop({ required: true })
  collectionSlug!: string;

  @Prop({ required: true })
  collectionLabel!: string;

  @Prop({
    required: true,
    enum: ['unique', 'simple_color', 'composite_matrix'],
  })
  variationType!: ProductVariationType;

  @Prop({ required: true })
  badgeLabel!: string;

  @Prop({ required: true })
  illustrationKey!: 'clutch-mare' | 'cachepo-cascata' | 'porta-guardanapo-folhagem';

  @Prop({ required: true })
  basePrice!: number;

  @Prop({ required: true, default: false })
  isStartingPrice!: boolean;

  @Prop({ required: false })
  composition?: string;

  @Prop({ required: true })
  dimensions!: string;

  @Prop({ type: [String], default: [] })
  materials!: string[];

  @Prop({ type: [ProductSwatchSubdocument], default: [] })
  swatches!: ICatalogSwatch[];

  @Prop({ type: [ProductVariantSubdocument], default: [] })
  variants!: ICatalogVariant[];

  @Prop({ type: [String], default: [] })
  artisanNotes!: string[];

  @Prop({ required: true, default: 0 })
  currentStock!: number;

  @Prop({ required: true, default: true })
  isActive!: boolean;
}

export const ProductSchema = SchemaFactory.createForClass(ProductEntity);
