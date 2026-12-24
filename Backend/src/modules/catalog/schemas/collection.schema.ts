import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { ISoftDeletable } from 'src/common/interfaces/base-repository.interface';

@Schema({ collection: 'collections', timestamps: true })
export class CollectionEntity extends Document implements ISoftDeletable {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  slug!: string;

  @Prop({ required: true, trim: true })
  label!: string;

  @Prop({ required: true, trim: true })
  description!: string;

  @Prop({ required: true, default: false })
  isFeatured!: boolean;

  @Prop({ required: true, default: true, index: true })
  isActive!: boolean;

  createdAt!: Date;
  updatedAt!: Date;
}

export const CollectionSchema = SchemaFactory.createForClass(CollectionEntity);
