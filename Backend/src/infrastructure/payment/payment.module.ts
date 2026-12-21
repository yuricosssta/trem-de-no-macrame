import { Global, Module } from '@nestjs/common';
import { PAYMENT_GATEWAY } from 'src/common/interfaces/payment-gateway.interface';
import { ManualPaymentGateway } from 'src/infrastructure/payment/manual-payment.gateway';

@Global()
@Module({
  providers: [
    {
      provide: PAYMENT_GATEWAY,
      useClass: ManualPaymentGateway,
    },
  ],
  exports: [PAYMENT_GATEWAY],
})
export class PaymentModule {}
