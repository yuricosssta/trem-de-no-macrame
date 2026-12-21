import { Injectable } from '@nestjs/common';
import {
  IPaymentChargeRequest,
  IPaymentChargeResult,
  IPaymentGateway,
} from 'src/common/interfaces/payment-gateway.interface';
import { Precision } from 'src/common/utils/precision.util';

@Injectable()
export class ManualPaymentGateway implements IPaymentGateway {
  readonly providerName = 'pix_manual';

  async createCharge(input: IPaymentChargeRequest): Promise<IPaymentChargeResult> {
    const roundedAmount = Precision.round(input.amount);
    return {
      provider: this.providerName,
      status: 'awaiting_manual_confirmation',
      referenceId: `MANUAL-${input.orderId}`,
      instructions: `Pagamento manual via Pix no valor de R$ ${roundedAmount.toFixed(2)}. Envie o comprovante pelo WhatsApp para confirmação.`,
    };
  }

  async confirmManualPayment(_orderId: string): Promise<boolean> {
    return true;
  }
}
