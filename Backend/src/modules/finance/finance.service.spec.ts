import { ConflictException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { IAuthUser } from 'src/modules/auth/interfaces/auth.interface';
import { FinanceService } from 'src/modules/finance/finance.service';
import {
  IFinanceEntry,
  IFinanceRepository,
} from 'src/modules/finance/interfaces/finance.interface';

const ACTOR: IAuthUser = {
  id: 'fin-1',
  name: 'Financeiro',
  email: 'fin@tremdeno.com.br',
  role: 'FINANCE',
  permissions: ['finance:read', 'finance:write'],
  isActive: true,
  isEnvAdmin: false,
  hasPassword: false,
};

function createHarness() {
  const repo: jest.Mocked<IFinanceRepository> = {
    createEntry: jest.fn().mockImplementation(async (input) => ({
      id: 'fin-entry-1',
      ...input,
      occurredAt: input.occurredAt.toISOString(),
      isActive: true,
      createdAt: '2026-12-22T20:00:00.000Z',
    })),
    findEntryById: jest.fn(),
    findByOrderId: jest.fn().mockResolvedValue(null),
    findEntries: jest.fn().mockResolvedValue([]),
    softCancel: jest.fn(),
  };

  const eventEmitter = {
    emit: jest.fn(),
  } as unknown as EventEmitter2;

  const service = new FinanceService(repo, eventEmitter);
  return { service, repo, eventEmitter };
}

describe('FinanceService', () => {
  it('registra lançamento de pedido pago com idempotência e Precision', async () => {
    const { service, repo, eventEmitter } = createHarness();

    const first = await service.recordOrderPaid({
      orderId: 'TN-20261222-ABCD',
      channel: 'storefront',
      paymentMethod: 'pix_manual',
      totalAmount: 230,
      paidAt: '2026-12-22T20:00:00.000Z',
      items: [
        {
          productId: 'p1',
          variantSku: 'CASCATA-CRU',
          quantity: 2,
          unitPrice: 115,
          unitCost: 42.5,
        },
      ],
    });

    expect(first.grossRevenue).toBe(230);
    expect(first.estimatedCost).toBe(85);
    expect(first.netMargin).toBe(145);
    expect(repo.createEntry).toHaveBeenCalledTimes(1);
    expect(eventEmitter.emit).toHaveBeenCalledWith(
      'finance.entry.recorded',
      expect.objectContaining({ orderId: 'TN-20261222-ABCD', netMargin: 145 }),
    );

    // Segunda entrega do mesmo evento deve ser idempotente
    repo.findByOrderId.mockResolvedValueOnce({
      id: 'existing',
      type: 'revenue',
      category: 'order_sale',
      source: 'order_event',
      description: 'Pedido vitrine pago',
      grossAmount: 230,
      estimatedCost: 85,
      feeAmount: 0,
      netAmount: 145,
      orderId: 'TN-20261222-ABCD',
      occurredAt: '2026-12-22T20:00:00.000Z',
      isActive: true,
      createdAt: '2026-12-22T20:00:00.000Z',
    });

    await service.recordOrderPaid({
      orderId: 'TN-20261222-ABCD',
      channel: 'storefront',
      paymentMethod: 'pix_manual',
      totalAmount: 230,
      paidAt: '2026-12-22T20:00:00.000Z',
      items: [],
    });
    expect(repo.createEntry).toHaveBeenCalledTimes(1);
  });

  it('calcula DRE simplificada e breakdown por categoria com Precision', async () => {
    const { service, repo } = createHarness();
    const entries: IFinanceEntry[] = [
      {
        id: '1',
        type: 'revenue',
        category: 'order_sale',
        source: 'order_event',
        description: 'Pedido 1',
        grossAmount: 200,
        estimatedCost: 60,
        feeAmount: 0,
        netAmount: 140,
        occurredAt: '2026-12-22T12:00:00.000Z',
        isActive: true,
        createdAt: '2026-12-22T12:00:00.000Z',
      },
      {
        id: '2',
        type: 'expense',
        category: 'materials',
        source: 'manual',
        description: 'Barbantes 24 fios',
        grossAmount: 40,
        estimatedCost: 0,
        feeAmount: 0,
        netAmount: -40,
        occurredAt: '2026-12-21T12:00:00.000Z',
        isActive: true,
        createdAt: '2026-12-21T12:00:00.000Z',
      },
    ];
    repo.findEntries.mockResolvedValueOnce(entries);

    const overview = await service.getOverview({ limit: 100 });
    expect(overview.summary.grossRevenue).toBe(200);
    expect(overview.summary.estimatedProductCost).toBe(60);
    expect(overview.summary.operatingExpenses).toBe(40);
    expect(overview.summary.netProfit).toBe(100);
    expect(overview.summary.profitMarginPercent).toBe(50);
    expect(overview.breakdownByCategory).toHaveLength(2);
  });

  it('permite estorno lógico de lançamento manual e bloqueia estorno de order_event', async () => {
    const { service, repo } = createHarness();

    repo.findEntryById.mockResolvedValueOnce({
      id: 'auto-1',
      type: 'revenue',
      category: 'order_sale',
      source: 'order_event',
      description: 'Pedido pago',
      grossAmount: 100,
      estimatedCost: 30,
      feeAmount: 0,
      netAmount: 70,
      occurredAt: '2026-12-22T12:00:00.000Z',
      isActive: true,
      createdAt: '2026-12-22T12:00:00.000Z',
    });

    await expect(
      service.cancelManualEntry('auto-1', 'Erro'),
    ).rejects.toBeInstanceOf(ConflictException);

    const created = await service.createManualEntry(
      {
        type: 'expense',
        category: 'packaging',
        description: 'Caixas kraft',
        grossAmount: 35.5,
        feeAmount: 0,
      },
      ACTOR,
    );
    expect(created.netAmount).toBe(-35.5);

    repo.findEntryById.mockResolvedValueOnce(created);
    repo.softCancel.mockResolvedValueOnce({
      ...created,
      isActive: false,
      cancelledReason: 'Duplicado',
    });
    const cancelled = await service.cancelManualEntry(created.id, 'Duplicado');
    expect(cancelled.isActive).toBe(false);
    expect(repo.softCancel).toHaveBeenCalledWith(created.id, 'Duplicado');
  });
});
