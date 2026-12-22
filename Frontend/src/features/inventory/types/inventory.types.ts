import type {
  ProductVariationType,
  SwatchTokenKey,
} from '@/features/catalog/types/catalog.types';

export type StockMovementType =
  | 'inbound'
  | 'manual_out'
  | 'adjustment'
  | 'reservation'
  | 'release'
  | 'sale_deduction';

export type StockAlertLevel = 'ok' | 'low_stock' | 'out_of_stock';

export interface InventorySkuItem {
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

export interface InventorySummary {
  totalActiveSkus: number;
  totalAvailableUnits: number;
  totalReservedUnits: number;
  outOfStockCount: number;
  lowStockCount: number;
  totalRetailValue: number;
  totalCostValue: number;
  lowStockThreshold: number;
}

export interface InventoryOverviewResponse {
  summary: InventorySummary;
  items: InventorySkuItem[];
  alerts: InventorySkuItem[];
}

export interface StockMovement {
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

export const MOVEMENT_TYPE_LABELS: Record<StockMovementType, string> = {
  inbound: 'entrada',
  manual_out: 'saída manual',
  adjustment: 'ajuste de inventário',
  reservation: 'reserva de pedido',
  release: 'liberação de reserva',
  sale_deduction: 'baixa por venda',
};
