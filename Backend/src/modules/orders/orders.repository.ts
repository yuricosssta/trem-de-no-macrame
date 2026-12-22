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
  IAdminOrder,
  ICreateOrderRecord,
  IOrder,
  IOrderAdminQuery,
  IOrdersRepository,
  IUpdateOrderRecord,
} from 'src/modules/orders/interfaces/order.interface';
import { OrderEntity } from 'src/modules/orders/schemas/order.schema';

const DB_UNAVAILABLE_MESSAGE =
  'Banco de dados indisponível. Configure MONGODB_URI para registrar e consultar pedidos.';

function toPublicOrder(doc: OrderEntity): IOrder {
  return {
    id: String(doc._id),
    code: doc.code,
    customerId: doc.customerId,
    customerName: doc.customerName,
    customerEmail: doc.customerEmail,
    customerPhone: doc.customerPhone,
    channel: doc.channel,
    status: doc.status,
    fulfillmentMethod: doc.fulfillmentMethod,
    paymentMethod: doc.paymentMethod,
    paymentReference: doc.paymentReference,
    paymentInstructions: doc.paymentInstructions,
    items: (doc.items ?? []).map((item) => ({
      productId: item.productId,
      productSlug: item.productSlug,
      variantSku: item.variantSku,
      name: item.name,
      colorLabel: item.colorLabel,
      kitSize: item.kitSize,
      quantity: item.quantity,
      unitPrice: Precision.round(item.unitPrice),
      lineTotal: Precision.round(item.lineTotal),
    })),
    subtotalAmount: Precision.round(doc.subtotalAmount),
    discountAmount: Precision.round(doc.discountAmount ?? 0),
    totalAmount: Precision.round(doc.totalAmount),
    notes: doc.notes,
    reservedUntil: doc.reservedUntil?.toISOString(),
    paidAt: doc.paidAt?.toISOString(),
    cancelledAt: doc.cancelledAt?.toISOString(),
    cancelReason: doc.cancelReason,
    isActive: doc.isActive,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
    updatedAt: (doc.updatedAt ?? new Date()).toISOString(),
  };
}

function toAdminOrder(doc: OrderEntity): IAdminOrder {
  const pub = toPublicOrder(doc);
  return {
    ...pub,
    items: (doc.items ?? []).map((item) => ({
      productId: item.productId,
      productSlug: item.productSlug,
      variantSku: item.variantSku,
      name: item.name,
      colorLabel: item.colorLabel,
      kitSize: item.kitSize,
      quantity: item.quantity,
      unitPrice: Precision.round(item.unitPrice),
      unitCost: Precision.round(item.unitCost ?? 0),
      lineTotal: Precision.round(item.lineTotal),
    })),
    estimatedCost: Precision.round(doc.estimatedCost ?? 0),
    estimatedMargin: Precision.round(doc.estimatedMargin ?? 0),
    createdById: doc.createdById,
    createdByName: doc.createdByName,
  };
}

@Injectable()
export class OrdersMongoRepository
  extends BaseRepository<OrderEntity>
  implements IOrdersRepository
{
  constructor(@InjectModel(OrderEntity.name) model: Model<OrderEntity>) {
    super(model);
  }

  private assertConnected(): void {
    if (this.model.db.readyState !== 1) {
      throw new ServiceUnavailableException(DB_UNAVAILABLE_MESSAGE);
    }
  }

  async createOrder(input: ICreateOrderRecord): Promise<IAdminOrder> {
    this.assertConnected();
    const created = await this.model.create({
      ...input,
      isActive: true,
    });
    return toAdminOrder(created);
  }

  async findPublicById(id: string): Promise<IOrder | null> {
    this.assertConnected();
    const objectId = toObjectId(id);
    const doc = await this.model
      .findOne({ _id: objectId, isActive: true } as QueryFilter<OrderEntity>)
      .exec();
    return doc ? toPublicOrder(doc) : null;
  }

  async findAdminById(id: string): Promise<IAdminOrder | null> {
    this.assertConnected();
    const objectId = toObjectId(id);
    const doc = await this.model.findById(objectId).exec();
    return doc ? toAdminOrder(doc) : null;
  }

  async findByCustomerId(customerId: string): Promise<IOrder[]> {
    this.assertConnected();
    const docs = await this.model
      .find({ customerId, isActive: true } as QueryFilter<OrderEntity>)
      .sort({ createdAt: -1 })
      .limit(50)
      .exec();
    return docs.map(toPublicOrder);
  }

  async findAllAdmin(query: IOrderAdminQuery): Promise<IAdminOrder[]> {
    this.assertConnected();
    const filter: QueryFilter<OrderEntity> = { isActive: true };
    if (query.status) {
      filter.status = query.status;
    }
    if (query.channel) {
      filter.channel = query.channel;
    }
    const limit = Math.min(200, Math.max(1, query.limit ?? 80));
    const docs = await this.model
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .exec();
    return docs.map(toAdminOrder);
  }

  async findExpiredReservations(now: Date): Promise<IAdminOrder[]> {
    this.assertConnected();
    const docs = await this.model
      .find({
        isActive: true,
        status: 'awaiting_payment',
        reservedUntil: { $lt: now },
      } as QueryFilter<OrderEntity>)
      .sort({ reservedUntil: 1 })
      .exec();
    return docs.map(toAdminOrder);
  }

  async updateOrder(
    id: string,
    input: IUpdateOrderRecord,
  ): Promise<IAdminOrder> {
    this.assertConnected();
    const objectId = toObjectId(id);
    const updated = await this.model
      .findByIdAndUpdate(objectId, { $set: input }, { new: true })
      .exec();
    if (!updated) {
      throw new NotFoundException('Pedido não encontrado.');
    }
    return toAdminOrder(updated);
  }
}

@Injectable()
export class OrdersUnavailableRepository implements IOrdersRepository {
  constructor(@Optional() _unused?: never) {}

  private fail(): never {
    throw new ServiceUnavailableException(DB_UNAVAILABLE_MESSAGE);
  }

  async createOrder(): Promise<IAdminOrder> {
    return this.fail();
  }

  async findPublicById(): Promise<IOrder | null> {
    return this.fail();
  }

  async findAdminById(): Promise<IAdminOrder | null> {
    return this.fail();
  }

  async findByCustomerId(): Promise<IOrder[]> {
    return this.fail();
  }

  async findAllAdmin(): Promise<IAdminOrder[]> {
    return this.fail();
  }

  async findExpiredReservations(): Promise<IAdminOrder[]> {
    return this.fail();
  }

  async updateOrder(): Promise<IAdminOrder> {
    return this.fail();
  }
}
