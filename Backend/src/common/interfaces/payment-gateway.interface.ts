export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

export interface IPaymentChargeRequest {
  orderId: string;
  amount: number;
  customerEmail?: string;
  description: string;
}

export interface IPaymentChargeResult {
  provider: string;
  status: 'awaiting_manual_confirmation' | 'pending' | 'paid';
  referenceId: string;
  instructions: string;
}

export interface IPaymentGateway {
  readonly providerName: string;
  createCharge(input: IPaymentChargeRequest): Promise<IPaymentChargeResult>;
  confirmManualPayment(orderId: string): Promise<boolean>;
}
