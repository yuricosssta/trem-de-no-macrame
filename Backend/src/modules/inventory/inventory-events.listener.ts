import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import {
  DOMAIN_EVENTS,
  IOrderPaidEvent,
  IStockDeductedEvent,
} from 'src/common/events/domain-events';
import { Precision } from 'src/common/utils/precision.util';

@Injectable()
export class InventoryEventsListener {
  private readonly logger = new Logger(InventoryEventsListener.name);

  constructor(private readonly eventEmitter: EventEmitter2) {}

  @OnEvent(DOMAIN_EVENTS.ORDER_PAID)
  async handleOrderPaid(event: IOrderPaidEvent): Promise<IStockDeductedEvent> {
    const deductedItems = event.items.map((item) => ({
      productId: item.productId,
      variantSku: item.variantSku,
      quantity: Precision.round(item.quantity, 0),
    }));

    const payload: IStockDeductedEvent = {
      orderId: event.orderId,
      deductedItems,
      occurredAt: new Date().toISOString(),
    };

    this.logger.log(
      `Baixa de estoque disparada para pedido ${event.orderId} (${deductedItems.length} item(ns)).`,
    );
    this.eventEmitter.emit(DOMAIN_EVENTS.STOCK_DEDUCTED, payload);
    return payload;
  }
}
