import {
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { IAuthUser } from 'src/modules/auth/interfaces/auth.interface';
import {
  IInventoryProductSnapshot,
  IInventoryRepository,
} from 'src/modules/inventory/interfaces/inventory.interface';
import { InventoryService } from 'src/modules/inventory/inventory.service';

const ACTOR: IAuthUser = {
  id: 'admin-1',
  name: 'Admin Teste',
  email: 'admin@tremdeno.com.br',
  role: 'ADMIN',
  permissions: ['inventory:read', 'inventory:write'],
  isActive: true,
  isEnvAdmin: true,
  hasPassword: false,
};

const UNIQUE_PRODUCT: IInventoryProductSnapshot = {
  id: '507f1f77bcf86cd799439011',
  slug: 'bolsa-clutch-mare',
  typeLabel: 'bolsa clutch',
  name: 'maré',
  categoryLabel: 'bolsas',
  variationType: 'unique',
  isActive: true,
  currentStock: 1,
  variants: [
    {
      sku: 'MARE-CRU',
      colorKey: 'cru',
      colorLabel: 'cru',
      price: 189,
      unitCost: 70,
      currentStock: 1,
      reservedStock: 0,
      isAvailable: true,
    },
  ],
};

const REGULAR_PRODUCT: IInventoryProductSnapshot = {
  id: '507f1f77bcf86cd799439022',
  slug: 'cachepo-cascata',
  typeLabel: 'cachepô',
  name: 'cascata',
  categoryLabel: 'decoração',
  variationType: 'simple_color',
  isActive: true,
  currentStock: 2,
  variants: [
    {
      sku: 'CASCATA-CRU',
      colorKey: 'cru',
      colorLabel: 'cru',
      price: 115,
      unitCost: 42.5,
      currentStock: 2,
      reservedStock: 1,
      isAvailable: true,
    },
    {
      sku: 'CASCATA-BEGE',
      colorKey: 'bege',
      colorLabel: 'bege',
      price: 115,
      unitCost: 42.5,
      currentStock: 0,
      reservedStock: 0,
      isAvailable: false,
    },
  ],
};

function createHarness() {
  const repo: jest.Mocked<IInventoryRepository> = {
    listAllProductsForInventory: jest
      .fn()
      .mockResolvedValue([UNIQUE_PRODUCT, REGULAR_PRODUCT]),
    findProductForInventory: jest.fn(),
    applyStockChange: jest.fn().mockImplementation(async (input) => ({
      id: 'mov-1',
      ...input.movement,
      createdAt: '2026-12-22T18:00:00.000Z',
    })),
    findMovements: jest.fn().mockResolvedValue([]),
  };

  const eventEmitter = {
    emit: jest.fn(),
  } as unknown as EventEmitter2;

  const service = new InventoryService(repo, eventEmitter);
  return { service, repo, eventEmitter };
}

describe('InventoryService', () => {
  it('calcula resumo KPI com Precision e ignora alerta de estoque baixo para peça única', async () => {
    const { service } = createHarness();
    const overview = await service.getOverview(2);

    expect(overview.summary.totalActiveSkus).toBe(3);
    expect(overview.summary.totalAvailableUnits).toBe(3);
    expect(overview.summary.totalReservedUnits).toBe(1);
    expect(overview.summary.outOfStockCount).toBe(1);
    expect(overview.summary.lowStockCount).toBe(1);
    expect(overview.summary.totalRetailValue).toBe(419);
    expect(overview.summary.totalCostValue).toBe(155);
    expect(overview.alerts[0].variantSku).toBe('CASCATA-BEGE');
    expect(overview.alerts[1].variantSku).toBe('CASCATA-CRU');
  });

  it('registra entrada e saída manual e bloqueia saída acima do saldo ou ajuste igual', async () => {
    const { service, repo } = createHarness();
    repo.findProductForInventory.mockResolvedValue(REGULAR_PRODUCT);

    const inbound = await service.recordManualMovement(
      {
        productId: REGULAR_PRODUCT.id,
        variantSku: 'CASCATA-CRU',
        type: 'inbound',
        quantity: 3,
        reason: 'Reposição de produção',
      },
      ACTOR,
    );
    expect(inbound.previousStock).toBe(2);
    expect(inbound.newStock).toBe(5);
    expect(inbound.quantityDelta).toBe(3);

    await expect(
      service.recordManualMovement(
        {
          productId: REGULAR_PRODUCT.id,
          variantSku: 'CASCATA-CRU',
          type: 'manual_out',
          quantity: 5,
          reason: 'Avaria',
        },
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    await expect(
      service.recordManualMovement(
        {
          productId: REGULAR_PRODUCT.id,
          variantSku: 'CASCATA-CRU',
          type: 'adjustment',
          quantity: 2,
          reason: 'Contagem idêntica',
        },
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('impede estoque maior que 1 em peça única', async () => {
    const { service, repo } = createHarness();
    repo.findProductForInventory.mockResolvedValue(UNIQUE_PRODUCT);

    await expect(
      service.recordManualMovement(
        {
          productId: UNIQUE_PRODUCT.id,
          variantSku: 'MARE-CRU',
          type: 'inbound',
          quantity: 1,
          reason: 'Tentativa inválida',
        },
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('baixa pedido pago consumindo primeiro de reservedStock e emite stock.deducted', async () => {
    const { service, repo, eventEmitter } = createHarness();
    repo.findProductForInventory.mockResolvedValue(REGULAR_PRODUCT);

    const result = await service.deductStockForPaidOrder({
      orderId: 'ord-1',
      channel: 'storefront',
      paymentMethod: 'pix_manual',
      totalAmount: 230,
      paidAt: '2026-12-22T18:00:00.000Z',
      items: [
        {
          productId: REGULAR_PRODUCT.id,
          variantSku: 'CASCATA-CRU',
          quantity: 2,
          unitPrice: 115,
          unitCost: 42.5,
        },
      ],
    });

    expect(repo.applyStockChange).toHaveBeenCalledWith(
      expect.objectContaining({
        newCurrentStock: 1,
        newReservedStock: 0,
      }),
    );
    expect(result.deductedItems).toHaveLength(1);
    expect(eventEmitter.emit).toHaveBeenCalledWith(
      'stock.deducted',
      expect.objectContaining({ orderId: 'ord-1' }),
    );
  });
});
