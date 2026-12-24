import {
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, QueryFilter } from 'mongoose';
import { BaseRepository } from 'src/common/repositories/base.repository';
import { toObjectId } from 'src/common/utils/object-id.util';
import { Precision } from 'src/common/utils/precision.util';
import {
  ICreateFinanceEntryRecord,
  IFinanceEntry,
  IFinanceQuery,
  IFinanceRepository,
} from 'src/modules/finance/interfaces/finance.interface';
import { FinanceEntryEntity } from 'src/modules/finance/schemas/finance-entry.schema';

const DB_UNAVAILABLE_MESSAGE =
  'Banco de dados indisponível. Configure MONGODB_URI para acessar o financeiro.';

function toFinanceEntryDto(doc: FinanceEntryEntity): IFinanceEntry {
  return {
    id: String(doc._id),
    type: doc.type,
    category: doc.category,
    source: doc.source,
    description: doc.description,
    grossAmount: Precision.round(doc.grossAmount),
    estimatedCost: Precision.round(doc.estimatedCost ?? 0),
    feeAmount: Precision.round(doc.feeAmount ?? 0),
    netAmount: Precision.round(doc.netAmount),
    orderId: doc.orderId,
    occurredAt: (doc.occurredAt ?? doc.createdAt ?? new Date()).toISOString(),
    notes: doc.notes,
    createdById: doc.createdById,
    createdByName: doc.createdByName,
    cancelledReason: doc.cancelledReason,
    cancelledAt: doc.cancelledAt?.toISOString(),
    isActive: doc.isActive,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

@Injectable()
export class FinanceMongoRepository
  extends BaseRepository<FinanceEntryEntity>
  implements IFinanceRepository
{
  constructor(
    @InjectModel(FinanceEntryEntity.name) model: Model<FinanceEntryEntity>,
  ) {
    super(model);
  }

  private assertConnected(): void {
    if (this.model.db.readyState !== 1) {
      throw new ServiceUnavailableException(DB_UNAVAILABLE_MESSAGE);
    }
  }

  async createEntry(input: ICreateFinanceEntryRecord): Promise<IFinanceEntry> {
    this.assertConnected();
    const created = await this.model.create({
      ...input,
      isActive: true,
    });
    return toFinanceEntryDto(created);
  }

  async findEntryById(id: string): Promise<IFinanceEntry | null> {
    this.assertConnected();
    const objectId = toObjectId(id);
    const doc = await this.model.findById(objectId).exec();
    return doc ? toFinanceEntryDto(doc) : null;
  }

  async findByOrderId(orderId: string): Promise<IFinanceEntry | null> {
    this.assertConnected();
    const doc = await this.model
      .findOne({
        orderId,
        source: 'order_event',
        isActive: true,
      } as QueryFilter<FinanceEntryEntity>)
      .exec();
    return doc ? toFinanceEntryDto(doc) : null;
  }

  async findEntries(query: IFinanceQuery): Promise<IFinanceEntry[]> {
    this.assertConnected();
    const filter: QueryFilter<FinanceEntryEntity> = { isActive: true };
    if (query.type) {
      filter.type = query.type;
    }
    if (query.category) {
      filter.category = query.category;
    }

    if (query.from || query.to) {
      const range: { $gte?: Date; $lte?: Date } = {};
      if (query.from) {
        range.$gte = new Date(`${query.from}T00:00:00.000Z`);
      }
      if (query.to) {
        range.$lte = new Date(`${query.to}T23:59:59.999Z`);
      }
      filter.occurredAt = range;
    }

    const limit = Math.min(300, Math.max(1, query.limit ?? 100));
    const docs = await this.model
      .find(filter)
      .sort({ occurredAt: -1, createdAt: -1 })
      .limit(limit)
      .exec();

    return docs.map(toFinanceEntryDto);
  }

  async softCancel(id: string, reason: string): Promise<IFinanceEntry> {
    this.assertConnected();
    await this.softDelete(id, { requireZeroStock: false });
    const objectId = toObjectId(id);
    const updated = await this.model
      .findByIdAndUpdate(
        objectId,
        {
          $set: {
            cancelledReason: reason,
            cancelledAt: new Date(),
          },
        },
        { new: true },
      )
      .exec();
    if (!updated) {
      throw new NotFoundException('Lançamento financeiro não encontrado.');
    }
    return toFinanceEntryDto(updated);
  }
}

@Injectable()
export class FinanceUnavailableRepository implements IFinanceRepository {
  constructor(@Optional() _unused?: never) {}

  private fail(): never {
    throw new ServiceUnavailableException(DB_UNAVAILABLE_MESSAGE);
  }

  async createEntry(): Promise<IFinanceEntry> {
    return this.fail();
  }

  async findEntryById(): Promise<IFinanceEntry | null> {
    return this.fail();
  }

  async findByOrderId(): Promise<IFinanceEntry | null> {
    return this.fail();
  }

  async findEntries(): Promise<IFinanceEntry[]> {
    return this.fail();
  }

  async softCancel(): Promise<IFinanceEntry> {
    return this.fail();
  }
}
