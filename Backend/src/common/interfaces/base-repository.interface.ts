import { QueryFilter, Types } from 'mongoose';

export interface ISoftDeletable {
  isActive: boolean;
  currentStock?: number;
}

export interface ISoftDeleteOptions {
  requireZeroStock?: boolean;
}

export interface IBaseRepository<T extends ISoftDeletable> {
  findById(id: string | Types.ObjectId): Promise<T | null>;
  findAllActive(filter?: QueryFilter<T>): Promise<T[]>;
  softDelete(id: string | Types.ObjectId, options?: ISoftDeleteOptions): Promise<T>;
}
