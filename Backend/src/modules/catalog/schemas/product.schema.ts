import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { ISoftDeletable } from 'src/common/interfaces/base-repository.interface';
import {
  ICreateProductVariantRecord,
  ICatalogProductImage,
  ICatalogSwatch,
  ProductIllustrationKey,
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
class ProductImageSubdocument {
  @Prop({ required: true })
  key!: string;

  @Prop({ required: true })
  url!: string;

  @Prop({ required: true })
  alt!: string;

  @Prop({ required: true, default: false })
  isPrimary!: boolean;

  @Prop({ required: false })
  colorKey?: string;

  @Prop({ required: false, enum: ['r2', 'noop'], default: 'r2' })
  provider?: 'r2' | 'noop';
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
  unitCost!: number;

  @Prop({ required: true, default: 0 })
  currentStock!: number;

  @Prop({ required: true, default: 0 })
  reservedStock!: number;

  @Prop({ required: true, default: true })
  isAvailable!: boolean;
}

@Schema({ collection: 'products', timestamps: true })
export class ProductEntity extends Document implements ISoftDeletable {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  slug!: string;

  @Prop({ required: true, index: true, lowercase: true, trim: true })
  categorySlug!: string;

  @Prop({ required: true })
  categoryLabel!: string;

  @Prop({ required: true })
  typeLabel!: string;

  @Prop({ required: true })
  name!: string;

  @Prop({ required: true })
  subtitle!: string;

  @Prop({ required: true, index: true, lowercase: true, trim: true })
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

  @Prop({
    required: true,
    enum: ['clutch-mare', 'cachepo-cascata', 'porta-guardanapo-folhagem'],
    default: 'cachepo-cascata',
  })
  illustrationKey!: ProductIllustrationKey;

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

  @Prop({ type: [ProductImageSubdocument], default: [] })
  images!: ICatalogProductImage[];

  @Prop({ type: [ProductSwatchSubdocument], default: [] })
  swatches!: ICatalogSwatch[];

  @Prop({ type: [ProductVariantSubdocument], default: [] })
  variants!: ICreateProductVariantRecord[];

  @Prop({ type: [String], default: [] })
  artisanNotes!: string[];

  @Prop({ required: true, default: 0 })
  currentStock!: number;

  @Prop({ required: true, default: true, index: true })
  isActive!: boolean;

  createdAt!: Date;
  updatedAt!: Date;
}

export const ProductSchema = SchemaFactory.createForClass(ProductEntity);
