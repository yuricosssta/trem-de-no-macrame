import { ConflictException, NotFoundException } from '@nestjs/common';
import { Document, Model, QueryFilter, Types } from 'mongoose';
import {
  IBaseRepository,
  ISoftDeletable,
  ISoftDeleteOptions,
} from 'src/common/interfaces/base-repository.interface';
import { toObjectId } from 'src/common/utils/object-id.util';

/**
 * Repositório base abstrato: único ponto de acesso permitido aos Models do Mongoose.
 * Garante uso de new Types.ObjectId(id) e proíbe hard delete (apenas isActive: false).
 */
export abstract class BaseRepository<T extends ISoftDeletable & Document>
  implements IBaseRepository<T>
{
  protected constructor(protected readonly model: Model<T>) {}

  async findById(id: string | Types.ObjectId): Promise<T | null> {
    const objectId = toObjectId(id);
    return this.model.findOne({ _id: objectId, isActive: true } as QueryFilter<T>).exec();
  }

  async findAllActive(filter: QueryFilter<T> = {}): Promise<T[]> {
    return this.model
      .find({ ...filter, isActive: true } as QueryFilter<T>)
      .exec();
  }

  async softDelete(
    id: string | Types.ObjectId,
    options: ISoftDeleteOptions = { requireZeroStock: true },
  ): Promise<T> {
    const objectId = toObjectId(id);
    const entity = await this.model.findById(objectId).exec();

    if (!entity) {
      throw new NotFoundException(`Registro não encontrado para o ID "${objectId.toHexString()}".`);
    }

    if (
      options.requireZeroStock &&
      typeof entity.currentStock === 'number' &&
      entity.currentStock !== 0
    ) {
      throw new ConflictException(
        `Não é possível inativar o registro enquanto houver saldo em estoque (currentStock = ${entity.currentStock}).`,
      );
    }

    const updated = await this.model
      .findByIdAndUpdate(
        objectId,
        { $set: { isActive: false } },
        { new: true },
      )
      .exec();

    if (!updated) {
      throw new NotFoundException(`Falha ao inativar o registro "${objectId.toHexString()}".`);
    }

    return updated;
  }
}
