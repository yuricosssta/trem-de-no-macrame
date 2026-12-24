import {
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, QueryFilter } from 'mongoose';
import { toObjectId } from 'src/common/utils/object-id.util';
import { Precision } from 'src/common/utils/precision.util';
import { ProductEntity } from 'src/modules/catalog/schemas/product.schema';
import {
  IApplyStockChangeInput,
  IInventoryProductSnapshot,
  IInventoryRepository,
  IStockMovement,
  IStockMovementQuery,
} from 'src/modules/inventory/interfaces/inventory.interface';
import { StockMovementEntity } from 'src/modules/inventory/schemas/stock-movement.schema';

const DB_UNAVAILABLE_MESSAGE =
  'Banco de dados indisponível. Configure MONGODB_URI para gerenciar o estoque.';

function toProductSnapshot(doc: ProductEntity): IInventoryProductSnapshot {
  return {
    id: String(doc._id),
    slug: doc.slug,
    typeLabel: doc.typeLabel,
    name: doc.name,
    categoryLabel: doc.categoryLabel,
    variationType: doc.variationType,
    isActive: doc.isActive,
    currentStock: doc.currentStock,
    variants: (doc.variants ?? []).map((variant) => ({
      sku: variant.sku,
      colorKey: variant.colorKey,
      colorLabel: variant.colorLabel,
      kitSize: variant.kitSize,
      price: Precision.round(variant.price),
      unitCost: Precision.round(variant.unitCost ?? 0),
      currentStock: variant.currentStock,
      reservedStock: variant.reservedStock ?? 0,
      isAvailable: variant.isAvailable,
    })),
  };
}

function toMovementDto(doc: StockMovementEntity): IStockMovement {
  return {
    id: String(doc._id),
    productId: doc.productId,
    productName: doc.productName,
    productSlug: doc.productSlug,
    variantSku: doc.variantSku,
    colorLabel: doc.colorLabel,
    kitSize: doc.kitSize,
    type: doc.type,
    quantityDelta: doc.quantityDelta,
    previousStock: doc.previousStock,
    newStock: doc.newStock,
    reason: doc.reason,
    orderId: doc.orderId,
    actorId: doc.actorId,
    actorName: doc.actorName,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

@Injectable()
export class InventoryMongoRepository implements IInventoryRepository {
  constructor(
    @InjectModel(StockMovementEntity.name)
    private readonly movementModel: Model<StockMovementEntity>,
    @InjectModel(ProductEntity.name)
    private readonly productModel: Model<ProductEntity>,
  ) {}

  private assertConnected(): void {
    if (
      this.movementModel.db.readyState !== 1 ||
      this.productModel.db.readyState !== 1
    ) {
      throw new ServiceUnavailableException(DB_UNAVAILABLE_MESSAGE);
    }
  }

  async listAllProductsForInventory(): Promise<IInventoryProductSnapshot[]> {
    this.assertConnected();
    const docs = await this.productModel
      .find({} as QueryFilter<ProductEntity>)
      .sort({ isActive: -1, name: 1 })
      .exec();
    return docs.map(toProductSnapshot);
  }

  async findProductForInventory(
    productId: string,
  ): Promise<IInventoryProductSnapshot | null> {
    this.assertConnected();
    const objectId = toObjectId(productId);
    const doc = await this.productModel.findById(objectId).exec();
    return doc ? toProductSnapshot(doc) : null;
  }

  async applyStockChange(
    input: IApplyStockChangeInput,
  ): Promise<IStockMovement> {
    this.assertConnected();
    const objectId = toObjectId(input.productId);

    const updated = await this.productModel
      .findOneAndUpdate(
        { _id: objectId } as QueryFilter<ProductEntity>,
        {
          $set: {
            currentStock: input.productTotalStock,
            'variants.$[v].currentStock': input.newCurrentStock,
            'variants.$[v].reservedStock': input.newReservedStock,
            'variants.$[v].isAvailable': input.newIsAvailable,
          },
        },
        {
          new: true,
          arrayFilters: [{ 'v.sku': input.variantSku }],
        },
      )
      .exec();

    if (!updated) {
      throw new NotFoundException(
        `Produto não encontrado para atualizar SKU "${input.variantSku}".`,
      );
    }

    const movement = await this.movementModel.create({
      ...input.movement,
      isActive: true,
    });

    return toMovementDto(movement);
  }

  async findMovements(query: IStockMovementQuery): Promise<IStockMovement[]> {
    this.assertConnected();
    const filter: QueryFilter<StockMovementEntity> = { isActive: true };
    if (query.productId) {
      filter.productId = query.productId;
    }
    if (query.variantSku) {
      filter.variantSku = query.variantSku.trim().toUpperCase();
    }
    if (query.type) {
      filter.type = query.type;
    }

    const limit = Math.min(200, Math.max(1, query.limit ?? 50));
    const docs = await this.movementModel
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .exec();

    return docs.map(toMovementDto);
  }
}

@Injectable()
export class InventoryUnavailableRepository implements IInventoryRepository {
  constructor(@Optional() _unused?: never) {}

  private fail(): never {
    throw new ServiceUnavailableException(DB_UNAVAILABLE_MESSAGE);
  }

  async listAllProductsForInventory(): Promise<IInventoryProductSnapshot[]> {
    return this.fail();
  }

  async findProductForInventory(): Promise<IInventoryProductSnapshot | null> {
    return this.fail();
  }

  async applyStockChange(): Promise<IStockMovement> {
    return this.fail();
  }

  async findMovements(): Promise<IStockMovement[]> {
    return this.fail();
  }
}
