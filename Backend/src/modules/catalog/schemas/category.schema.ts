import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { ISoftDeletable } from 'src/common/interfaces/base-repository.interface';

@Schema({ collection: 'categories', timestamps: true })
export class CategoryEntity extends Document implements ISoftDeletable {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  slug!: string;

  @Prop({ required: true, trim: true })
  label!: string;

  @Prop({ required: true, trim: true })
  description!: string;

  @Prop({ required: true, default: 0 })
  sortOrder!: number;

  @Prop({ required: true, default: true, index: true })
  isActive!: boolean;

  createdAt!: Date;
  updatedAt!: Date;
}

export const CategorySchema = SchemaFactory.createForClass(CategoryEntity);
