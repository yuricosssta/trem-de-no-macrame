import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  DOMAIN_EVENTS,
  IOrderPaidEvent,
} from 'src/common/events/domain-events';
import { FinanceService } from 'src/modules/finance/finance.service';

@Injectable()
export class FinanceEventsListener {
  private readonly logger = new Logger(FinanceEventsListener.name);

  constructor(private readonly financeService: FinanceService) {}

  @OnEvent(DOMAIN_EVENTS.ORDER_PAID)
  async handleOrderPaid(event: IOrderPaidEvent): Promise<void> {
    try {
      const payload = await this.financeService.recordOrderPaid(event);
      this.logger.log(
        `Lançamento financeiro registrado para pedido ${event.orderId} (receita: R$ ${payload.grossRevenue.toFixed(2)}, margem: R$ ${payload.netMargin.toFixed(2)}).`,
      );
    } catch (error) {
      this.logger.error(
        `Falha ao registrar lançamento financeiro do pedido ${event.orderId}: ${(error as Error).message}`,
      );
    }
  }
}
