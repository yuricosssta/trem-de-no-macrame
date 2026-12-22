import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { ISoftDeletable } from 'src/common/interfaces/base-repository.interface';
import {
  FulfillmentPreference,
  UserRole,
} from 'src/modules/auth/interfaces/auth.interface';

@Schema({ collection: 'users', timestamps: true })
export class UserEntity extends Document implements ISoftDeletable {
  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    index: true,
  })
  email!: string;

  @Prop({ type: String, unique: true, sparse: true })
  googleId?: string;

  @Prop({ type: String })
  avatarUrl?: string;

  @Prop({
    type: String,
    required: true,
    enum: ['ADMIN', 'CATALOG', 'SALES', 'FINANCE', 'CUSTOMER'],
    default: 'CUSTOMER',
    index: true,
  })
  role!: UserRole;

  @Prop({ type: Boolean, default: true, index: true })
  isActive!: boolean;

  @Prop({ type: Number, default: 0 })
  tokenVersion!: number;

  @Prop({
    type: String,
    enum: ['pickup_lafaiete', 'pickup_congonhas', 'shipping'],
    default: 'pickup_lafaiete',
  })
  preferredFulfillment!: FulfillmentPreference;

  @Prop({ type: String, default: null })
  phoneEncrypted?: string | null;

  @Prop({ type: String, default: null })
  cpfEncrypted?: string | null;

  @Prop({ type: String, default: null })
  addressEncrypted?: string | null;

  @Prop({ type: String })
  passwordHash?: string;

  @Prop({ type: String })
  refreshTokenHash?: string;

  @Prop({ type: Date })
  refreshTokenExpiresAt?: Date;

  @Prop({ type: String, index: true, sparse: true })
  passwordResetTokenHash?: string;

  @Prop({ type: Date })
  passwordResetExpiresAt?: Date;

  @Prop({ type: String })
  invitedBy?: string;

  @Prop({ type: Date })
  lastLoginAt?: Date;

  createdAt!: Date;
  updatedAt!: Date;
}

export const UserSchema = SchemaFactory.createForClass(UserEntity);
