import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  DOMAIN_EVENTS,
  IOrderPaidEvent,
  IStockDeductedEvent,
} from 'src/common/events/domain-events';
import { Precision } from 'src/common/utils/precision.util';
import { IAuthUser } from 'src/modules/auth/interfaces/auth.interface';
import {
  CreateManualMovementDto,
  StockMovementsQueryDto,
} from 'src/modules/inventory/dto/inventory.dto';
import {
  IInventoryOverviewResponse,
  IInventoryProductSnapshot,
  IInventoryRepository,
  IInventorySkuItem,
  INVENTORY_REPOSITORY,
  IOrderStockItem,
  IStockMovement,
  StockAlertLevel,
} from 'src/modules/inventory/interfaces/inventory.interface';

function computeProductTotalStock(
  product: IInventoryProductSnapshot,
  targetSku: string,
  newCurrentStock: number,
): number {
  let total = 0;
  for (const variant of product.variants) {
    const qty = variant.sku === targetSku ? newCurrentStock : variant.currentStock;
    total = Precision.add(total, qty);
  }
  return Math.trunc(total);
}

@Injectable()
export class InventoryService {
  constructor(
    @Inject(INVENTORY_REPOSITORY)
    private readonly inventoryRepository: IInventoryRepository,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async getOverview(threshold = 2): Promise<IInventoryOverviewResponse> {
    const products =
      await this.inventoryRepository.listAllProductsForInventory();

    const items: IInventorySkuItem[] = [];
    let totalActiveSkus = 0;
    let totalAvailableUnits = 0;
    let totalReservedUnits = 0;
    let outOfStockCount = 0;
    let lowStockCount = 0;
    let totalRetailValue = 0;
    let totalCostValue = 0;

    for (const product of products) {
      const fullName = `${product.typeLabel} ${product.name}`.trim();

      for (const variant of product.variants) {
        const currentStock = Math.max(0, Math.trunc(variant.currentStock));
        const reservedStock = Math.max(0, Math.trunc(variant.reservedStock));

        let alertLevel: StockAlertLevel = 'ok';
        if (product.isActive) {
          totalActiveSkus += 1;
          if (currentStock === 0) {
            alertLevel = 'out_of_stock';
            outOfStockCount += 1;
          } else if (
            product.variationType !== 'unique' &&
            currentStock <= threshold
          ) {
            alertLevel = 'low_stock';
            lowStockCount += 1;
          }

          totalAvailableUnits = Precision.add(totalAvailableUnits, currentStock);
          totalReservedUnits = Precision.add(totalReservedUnits, reservedStock);
          totalRetailValue = Precision.add(
            totalRetailValue,
            Precision.multiply(variant.price, currentStock),
          );
          totalCostValue = Precision.add(
            totalCostValue,
            Precision.multiply(variant.unitCost, currentStock),
          );
        }

        items.push({
          productId: product.id,
          productSlug: product.slug,
          productName: fullName,
          categoryLabel: product.categoryLabel,
          variationType: product.variationType,
          isProductActive: product.isActive,
          variantSku: variant.sku,
          colorKey: variant.colorKey,
          colorLabel: variant.colorLabel,
          kitSize: variant.kitSize,
          price: Precision.round(variant.price),
          unitCost: Precision.round(variant.unitCost),
          currentStock,
          reservedStock,
          isAvailable: variant.isAvailable,
          alertLevel,
        });
      }
    }

    const alerts = items
      .filter((item) => item.alertLevel !== 'ok')
      .sort((a, b) => {
        if (a.alertLevel === b.alertLevel) {
          return a.currentStock - b.currentStock;
        }
        return a.alertLevel === 'out_of_stock' ? -1 : 1;
      });

    return {
      summary: {
        totalActiveSkus,
        totalAvailableUnits: Math.trunc(totalAvailableUnits),
        totalReservedUnits: Math.trunc(totalReservedUnits),
        outOfStockCount,
        lowStockCount,
        totalRetailValue: Precision.round(totalRetailValue),
        totalCostValue: Precision.round(totalCostValue),
        lowStockThreshold: threshold,
      },
      items,
      alerts,
    };
  }

  async listMovements(
    query: StockMovementsQueryDto,
  ): Promise<IStockMovement[]> {
    return this.inventoryRepository.findMovements(query);
  }

  async recordManualMovement(
    dto: CreateManualMovementDto,
    actor: IAuthUser,
  ): Promise<IStockMovement> {
    const product = await this.inventoryRepository.findProductForInventory(
      dto.productId,
    );
    if (!product) {
      throw new NotFoundException('Produto não encontrado.');
    }

    const variant = product.variants.find((item) => item.sku === dto.variantSku);
    if (!variant) {
      throw new NotFoundException(
        `Variante com SKU "${dto.variantSku}" não encontrada neste produto.`,
      );
    }

    const previousStock = Math.max(0, Math.trunc(variant.currentStock));
    const reservedStock = Math.max(0, Math.trunc(variant.reservedStock));
    let newStock = previousStock;
    let quantityDelta = 0;

    if (dto.type === 'inbound') {
      newStock = Math.trunc(Precision.add(previousStock, dto.quantity));
      quantityDelta = dto.quantity;
    } else if (dto.type === 'manual_out') {
      if (dto.quantity > previousStock) {
        throw new ConflictException(
          `Saldo insuficiente em estoque para saída (disponível: ${previousStock}).`,
        );
      }
      newStock = Math.trunc(Precision.subtract(previousStock, dto.quantity));
      quantityDelta = -dto.quantity;
    } else {
      newStock = dto.quantity;
      quantityDelta = Math.trunc(Precision.subtract(newStock, previousStock));
      if (quantityDelta === 0) {
        throw new BadRequestException(
          'O saldo informado já é igual ao estoque atual desta variante.',
        );
      }
    }

    if (product.variationType === 'unique' && newStock + reservedStock > 1) {
      throw new BadRequestException(
        'Peça única pode ter no máximo 1 unidade somando disponível e reservado.',
      );
    }

    const productTotalStock = computeProductTotalStock(
      product,
      variant.sku,
      newStock,
    );
    const fullName = `${product.typeLabel} ${product.name}`.trim();

    return this.inventoryRepository.applyStockChange({
      productId: product.id,
      variantSku: variant.sku,
      newCurrentStock: newStock,
      newReservedStock: reservedStock,
      newIsAvailable: newStock > 0,
      productTotalStock,
      movement: {
        productId: product.id,
        productName: fullName,
        productSlug: product.slug,
        variantSku: variant.sku,
        colorLabel: variant.colorLabel,
        kitSize: variant.kitSize,
        type: dto.type,
        quantityDelta,
        previousStock,
        newStock,
        reason: dto.reason,
        actorId: actor.id,
        actorName: actor.name,
      },
    });
  }

  async reserveStockForOrder(
    orderId: string,
    items: IOrderStockItem[],
  ): Promise<IStockMovement[]> {
    const snapshots = new Map<string, IInventoryProductSnapshot>();

    for (const item of items) {
      let product = snapshots.get(item.productId) ?? null;
      if (!product) {
        product = await this.inventoryRepository.findProductForInventory(
          item.productId,
        );
        if (!product || !product.isActive) {
          throw new NotFoundException(
            `Produto "${item.productId}" indisponível para reserva.`,
          );
        }
        snapshots.set(item.productId, product);
      }

      const variant = product.variants.find((v) => v.sku === item.variantSku);
      if (!variant) {
        throw new NotFoundException(
          `SKU "${item.variantSku}" não encontrado para reserva.`,
        );
      }

      const qty = Math.trunc(Precision.round(item.quantity, 0));
      if (variant.currentStock < qty) {
        throw new ConflictException(
          `Estoque insuficiente para "${product.name}" (${variant.colorLabel}). Disponível: ${variant.currentStock}.`,
        );
      }
    }

    const movements: IStockMovement[] = [];
    for (const item of items) {
      const product = await this.inventoryRepository.findProductForInventory(
        item.productId,
      );
      if (!product) continue;
      const variant = product.variants.find((v) => v.sku === item.variantSku);
      if (!variant) continue;

      const qty = Math.trunc(Precision.round(item.quantity, 0));
      const previousStock = variant.currentStock;
      const newStock = Math.trunc(Precision.subtract(previousStock, qty));
      const newReserved = Math.trunc(Precision.add(variant.reservedStock, qty));
      const productTotalStock = computeProductTotalStock(
        product,
        variant.sku,
        newStock,
      );

      const movement = await this.inventoryRepository.applyStockChange({
        productId: product.id,
        variantSku: variant.sku,
        newCurrentStock: newStock,
        newReservedStock: newReserved,
        newIsAvailable: newStock > 0,
        productTotalStock,
        movement: {
          productId: product.id,
          productName: `${product.typeLabel} ${product.name}`.trim(),
          productSlug: product.slug,
          variantSku: variant.sku,
          colorLabel: variant.colorLabel,
          kitSize: variant.kitSize,
          type: 'reservation',
          quantityDelta: -qty,
          previousStock,
          newStock,
          reason: `Reserva do pedido ${orderId}`,
          orderId,
        },
      });
      movements.push(movement);
    }

    return movements;
  }

  async releaseReservationForOrder(
    orderId: string,
    items: IOrderStockItem[],
    reason: string,
  ): Promise<IStockMovement[]> {
    const movements: IStockMovement[] = [];

    for (const item of items) {
      const product = await this.inventoryRepository.findProductForInventory(
        item.productId,
      );
      if (!product) continue;
      const variant = product.variants.find((v) => v.sku === item.variantSku);
      if (!variant) continue;

      const requested = Math.trunc(Precision.round(item.quantity, 0));
      const releasable = Math.min(requested, Math.max(0, variant.reservedStock));
      if (releasable <= 0) continue;

      const previousStock = variant.currentStock;
      const newStock = Math.trunc(Precision.add(previousStock, releasable));
      const newReserved = Math.trunc(
        Precision.subtract(variant.reservedStock, releasable),
      );
      const productTotalStock = computeProductTotalStock(
        product,
        variant.sku,
        newStock,
      );

      const movement = await this.inventoryRepository.applyStockChange({
        productId: product.id,
        variantSku: variant.sku,
        newCurrentStock: newStock,
        newReservedStock: newReserved,
        newIsAvailable: newStock > 0,
        productTotalStock,
        movement: {
          productId: product.id,
          productName: `${product.typeLabel} ${product.name}`.trim(),
          productSlug: product.slug,
          variantSku: variant.sku,
          colorLabel: variant.colorLabel,
          kitSize: variant.kitSize,
          type: 'release',
          quantityDelta: releasable,
          previousStock,
          newStock,
          reason: reason || `Liberação de reserva do pedido ${orderId}`,
          orderId,
        },
      });
      movements.push(movement);
    }

    return movements;
  }

  async deductStockForPaidOrder(
    event: IOrderPaidEvent,
  ): Promise<IStockDeductedEvent> {
    const deductedItems: IStockDeductedEvent['deductedItems'] = [];

    for (const item of event.items) {
      const qty = Math.trunc(Precision.round(item.quantity, 0));
      const product = await this.inventoryRepository.findProductForInventory(
        item.productId,
      );

      if (product) {
        const variant = product.variants.find((v) => v.sku === item.variantSku);
        if (variant) {
          const fromReserved = Math.min(
            qty,
            Math.max(0, variant.reservedStock),
          );
          const fromAvailable = Math.trunc(
            Precision.subtract(qty, fromReserved),
          );

          const previousStock = variant.currentStock;
          const newStock = Math.max(
            0,
            Math.trunc(Precision.subtract(previousStock, fromAvailable)),
          );
          const newReserved = Math.max(
            0,
            Math.trunc(Precision.subtract(variant.reservedStock, fromReserved)),
          );
          const productTotalStock = computeProductTotalStock(
            product,
            variant.sku,
            newStock,
          );

          await this.inventoryRepository.applyStockChange({
            productId: product.id,
            variantSku: variant.sku,
            newCurrentStock: newStock,
            newReservedStock: newReserved,
            newIsAvailable: newStock > 0,
            productTotalStock,
            movement: {
              productId: product.id,
              productName: `${product.typeLabel} ${product.name}`.trim(),
              productSlug: product.slug,
              variantSku: variant.sku,
              colorLabel: variant.colorLabel,
              kitSize: variant.kitSize,
              type: 'sale_deduction',
              quantityDelta: -qty,
              previousStock,
              newStock,
              reason:
                fromReserved > 0
                  ? `Baixa de reserva após pagamento do pedido ${event.orderId}`
                  : `Baixa direta após venda paga (${event.orderId})`,
              orderId: event.orderId,
            },
          });
        }
      }

      deductedItems.push({
        productId: item.productId,
        variantSku: item.variantSku,
        quantity: qty,
      });
    }

    const payload: IStockDeductedEvent = {
      orderId: event.orderId,
      deductedItems,
      occurredAt: new Date().toISOString(),
    };

    this.eventEmitter.emit(DOMAIN_EVENTS.STOCK_DEDUCTED, payload);
    return payload;
  }
}
