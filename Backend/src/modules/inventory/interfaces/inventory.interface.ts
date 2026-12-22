import {
  ProductVariationType,
  SwatchTokenKey,
} from 'src/modules/catalog/interfaces/catalog.interface';

export const INVENTORY_REPOSITORY = Symbol('INVENTORY_REPOSITORY');

export type StockMovementType =
  | 'inbound'
  | 'manual_out'
  | 'adjustment'
  | 'reservation'
  | 'release'
  | 'sale_deduction';

export type StockAlertLevel = 'ok' | 'low_stock' | 'out_of_stock';

export interface IStockMovement {
  id: string;
  productId: string;
  productName: string;
  productSlug: string;
  variantSku: string;
  colorLabel: string;
  kitSize?: number;
  type: StockMovementType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  orderId?: string;
  actorId?: string;
  actorName?: string;
  createdAt: string;
}

export interface ICreateStockMovementInput {
  productId: string;
  productName: string;
  productSlug: string;
  variantSku: string;
  colorLabel: string;
  kitSize?: number;
  type: StockMovementType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  orderId?: string;
  actorId?: string;
  actorName?: string;
}

export interface IInventorySkuItem {
  productId: string;
  productSlug: string;
  productName: string;
  categoryLabel: string;
  variationType: ProductVariationType;
  isProductActive: boolean;
  variantSku: string;
  colorKey: SwatchTokenKey;
  colorLabel: string;
  kitSize?: number;
  price: number;
  unitCost: number;
  currentStock: number;
  reservedStock: number;
  isAvailable: boolean;
  alertLevel: StockAlertLevel;
}

export interface IInventorySummary {
  totalActiveSkus: number;
  totalAvailableUnits: number;
  totalReservedUnits: number;
  outOfStockCount: number;
  lowStockCount: number;
  totalRetailValue: number;
  totalCostValue: number;
  lowStockThreshold: number;
}

export interface IInventoryOverviewResponse {
  summary: IInventorySummary;
  items: IInventorySkuItem[];
  alerts: IInventorySkuItem[];
}

export interface IStockMovementQuery {
  productId?: string;
  variantSku?: string;
  type?: StockMovementType;
  limit?: number;
}

export interface IInventoryVariantSnapshot {
  sku: string;
  colorKey: SwatchTokenKey;
  colorLabel: string;
  kitSize?: number;
  price: number;
  unitCost: number;
  currentStock: number;
  reservedStock: number;
  isAvailable: boolean;
}

export interface IInventoryProductSnapshot {
  id: string;
  slug: string;
  typeLabel: string;
  name: string;
  categoryLabel: string;
  variationType: ProductVariationType;
  isActive: boolean;
  currentStock: number;
  variants: IInventoryVariantSnapshot[];
}

export interface IApplyStockChangeInput {
  productId: string;
  variantSku: string;
  newCurrentStock: number;
  newReservedStock: number;
  newIsAvailable: boolean;
  productTotalStock: number;
  movement: ICreateStockMovementInput;
}

export interface IOrderStockItem {
  productId: string;
  variantSku: string;
  quantity: number;
}

export interface IInventoryRepository {
  listAllProductsForInventory(): Promise<IInventoryProductSnapshot[]>;
  findProductForInventory(
    productId: string,
  ): Promise<IInventoryProductSnapshot | null>;
  applyStockChange(input: IApplyStockChangeInput): Promise<IStockMovement>;
  findMovements(query: IStockMovementQuery): Promise<IStockMovement[]>;
}
