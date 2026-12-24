import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  DOMAIN_EVENTS,
  IFinanceEntryRecordedEvent,
  IOrderPaidEvent,
} from 'src/common/events/domain-events';
import { Precision } from 'src/common/utils/precision.util';
import { IAuthUser } from 'src/modules/auth/interfaces/auth.interface';
import {
  CreateManualFinanceEntryDto,
  FinanceOverviewQueryDto,
} from 'src/modules/finance/dto/finance.dto';
import {
  FINANCE_REPOSITORY,
  FinanceEntryCategory,
  IFinanceCategoryBreakdown,
  IFinanceEntry,
  IFinanceOverviewResponse,
  IFinanceRepository,
} from 'src/modules/finance/interfaces/finance.interface';

@Injectable()
export class FinanceService {
  constructor(
    @Inject(FINANCE_REPOSITORY)
    private readonly financeRepository: IFinanceRepository,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async recordOrderPaid(
    event: IOrderPaidEvent,
  ): Promise<IFinanceEntryRecordedEvent> {
    const existing = await this.financeRepository.findByOrderId(event.orderId);
    if (existing) {
      return {
        orderId: event.orderId,
        grossRevenue: existing.grossAmount,
        estimatedCost: existing.estimatedCost,
        netMargin: existing.netAmount,
        recordedAt: existing.occurredAt,
      };
    }

    const grossRevenue = Precision.round(event.totalAmount);
    const estimatedCost = event.items.reduce(
      (acc, item) =>
        Precision.add(acc, Precision.multiply(item.unitCost, item.quantity)),
      0,
    );
    const netMargin = Precision.subtract(grossRevenue, estimatedCost);
    const occurredAt = event.paidAt ? new Date(event.paidAt) : new Date();

    const created = await this.financeRepository.createEntry({
      type: 'revenue',
      category: 'order_sale',
      source: 'order_event',
      description:
        event.channel === 'manual_admin'
          ? `Venda manual paga (${event.orderId})`
          : `Pedido vitrine pago (${event.orderId})`,
      grossAmount: grossRevenue,
      estimatedCost: Precision.round(estimatedCost),
      feeAmount: 0,
      netAmount: netMargin,
      orderId: event.orderId,
      occurredAt,
    });

    const payload: IFinanceEntryRecordedEvent = {
      orderId: event.orderId,
      grossRevenue: created.grossAmount,
      estimatedCost: created.estimatedCost,
      netMargin: created.netAmount,
      recordedAt: created.occurredAt,
    };

    this.eventEmitter.emit(DOMAIN_EVENTS.FINANCE_ENTRY_RECORDED, payload);
    return payload;
  }

  async getOverview(
    query: FinanceOverviewQueryDto,
  ): Promise<IFinanceOverviewResponse> {
    const items = await this.financeRepository.findEntries(query);

    let grossRevenue = 0;
    let estimatedProductCost = 0;
    let totalFees = 0;
    let operatingExpenses = 0;

    const categoryMap = new Map<
      FinanceEntryCategory,
      IFinanceCategoryBreakdown
    >();

    for (const entry of items) {
      if (entry.type === 'revenue') {
        grossRevenue = Precision.add(grossRevenue, entry.grossAmount);
        estimatedProductCost = Precision.add(
          estimatedProductCost,
          entry.estimatedCost,
        );
        totalFees = Precision.add(totalFees, entry.feeAmount);
      } else {
        operatingExpenses = Precision.add(operatingExpenses, entry.grossAmount);
        if (entry.category === 'fees') {
          totalFees = Precision.add(totalFees, entry.grossAmount);
        }
      }

      const existingBucket = categoryMap.get(entry.category);
      if (existingBucket) {
        existingBucket.totalAmount = Precision.add(
          existingBucket.totalAmount,
          entry.grossAmount,
        );
        existingBucket.count += 1;
      } else {
        categoryMap.set(entry.category, {
          category: entry.category,
          type: entry.type,
          totalAmount: Precision.round(entry.grossAmount),
          count: 1,
        });
      }
    }

    const totalOutflows = Precision.add(
      Precision.add(estimatedProductCost, operatingExpenses),
      items
        .filter((e) => e.type === 'revenue')
        .reduce((acc, e) => Precision.add(acc, e.feeAmount), 0),
    );
    const netProfit = Precision.subtract(grossRevenue, totalOutflows);
    const profitMarginPercent =
      grossRevenue > 0
        ? Precision.round(
            Precision.multiply(Precision.divide(netProfit, grossRevenue), 100),
          )
        : 0;

    const breakdownByCategory = Array.from(categoryMap.values()).sort(
      (a, b) => b.totalAmount - a.totalAmount,
    );

    return {
      summary: {
        grossRevenue: Precision.round(grossRevenue),
        estimatedProductCost: Precision.round(estimatedProductCost),
        totalFees: Precision.round(totalFees),
        operatingExpenses: Precision.round(operatingExpenses),
        netProfit: Precision.round(netProfit),
        profitMarginPercent,
        entryCount: items.length,
      },
      breakdownByCategory,
      items,
    };
  }

  async createManualEntry(
    dto: CreateManualFinanceEntryDto,
    actor: IAuthUser,
  ): Promise<IFinanceEntry> {
    const grossAmount = Precision.round(dto.grossAmount);
    const feeAmount =
      dto.type === 'revenue' ? Precision.round(dto.feeAmount ?? 0) : 0;
    const netAmount =
      dto.type === 'revenue'
        ? Precision.subtract(grossAmount, feeAmount)
        : Precision.multiply(grossAmount, -1);

    const occurredAt = dto.occurredAt
      ? new Date(`${dto.occurredAt}T12:00:00.000Z`)
      : new Date();

    return this.financeRepository.createEntry({
      type: dto.type,
      category: dto.category,
      source: 'manual',
      description: dto.description,
      grossAmount,
      estimatedCost: 0,
      feeAmount,
      netAmount,
      occurredAt,
      notes: dto.notes,
      createdById: actor.id,
      createdByName: actor.name,
    });
  }

  async cancelManualEntry(id: string, reason: string): Promise<IFinanceEntry> {
    const existing = await this.financeRepository.findEntryById(id);
    if (!existing || !existing.isActive) {
      throw new NotFoundException('Lançamento financeiro não encontrado.');
    }

    if (existing.source === 'order_event') {
      throw new ConflictException(
        'Lançamentos gerados automaticamente por pedidos não podem ser estornados manualmente.',
      );
    }

    return this.financeRepository.softCancel(id, reason);
  }
}
