import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  DOMAIN_EVENTS,
  IOrderCancelledEvent,
  IOrderPaidEvent,
} from 'src/common/events/domain-events';
import { InventoryService } from 'src/modules/inventory/inventory.service';

@Injectable()
export class InventoryEventsListener {
  private readonly logger = new Logger(InventoryEventsListener.name);

  constructor(private readonly inventoryService: InventoryService) {}

  @OnEvent(DOMAIN_EVENTS.ORDER_PAID)
  async handleOrderPaid(event: IOrderPaidEvent): Promise<void> {
    try {
      const payload = await this.inventoryService.deductStockForPaidOrder(event);
      this.logger.log(
        `Baixa de estoque registrada para pedido ${event.orderId} (${payload.deductedItems.length} item(ns)).`,
      );
    } catch (error) {
      this.logger.error(
        `Falha ao baixar estoque do pedido ${event.orderId}: ${(error as Error).message}`,
      );
    }
  }

  @OnEvent(DOMAIN_EVENTS.ORDER_CANCELLED)
  async handleOrderCancelled(event: IOrderCancelledEvent): Promise<void> {
    if (!event.items || event.items.length === 0) {
      return;
    }

    try {
      const movements = await this.inventoryService.releaseReservationForOrder(
        event.orderId,
        event.items,
        event.reason,
      );
      this.logger.log(
        `Reserva liberada para pedido ${event.orderId} (${movements.length} movimentação(ões)).`,
      );
    } catch (error) {
      this.logger.error(
        `Falha ao liberar reserva do pedido ${event.orderId}: ${(error as Error).message}`,
      );
    }
  }
}
