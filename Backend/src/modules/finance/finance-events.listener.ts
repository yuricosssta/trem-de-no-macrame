import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import {
  DOMAIN_EVENTS,
  IFinanceEntryRecordedEvent,
  IOrderPaidEvent,
} from 'src/common/events/domain-events';
import { Precision } from 'src/common/utils/precision.util';

@Injectable()
export class FinanceEventsListener {
  private readonly logger = new Logger(FinanceEventsListener.name);

  constructor(private readonly eventEmitter: EventEmitter2) {}

  @OnEvent(DOMAIN_EVENTS.ORDER_PAID)
  async handleOrderPaid(
    event: IOrderPaidEvent,
  ): Promise<IFinanceEntryRecordedEvent> {
    const grossRevenue = Precision.round(event.totalAmount);
    const estimatedCost = event.items.reduce(
      (acc, item) =>
        Precision.add(acc, Precision.multiply(item.unitCost, item.quantity)),
      0,
    );
    const netMargin = Precision.subtract(grossRevenue, estimatedCost);

    const payload: IFinanceEntryRecordedEvent = {
      orderId: event.orderId,
      grossRevenue,
      estimatedCost,
      netMargin,
      recordedAt: new Date().toISOString(),
    };

    this.logger.log(
      `Lançamento financeiro disparado para pedido ${event.orderId} (receita: R$ ${grossRevenue.toFixed(2)}, margem: R$ ${netMargin.toFixed(2)}).`,
    );
    this.eventEmitter.emit(DOMAIN_EVENTS.FINANCE_ENTRY_RECORDED, payload);
    return payload;
  }
}
