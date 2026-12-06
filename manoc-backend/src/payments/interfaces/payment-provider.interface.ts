import { PaymentMethod, PaymentProvider as PaymentProviderEnum, PaymentStatus } from '../../common/enums/domain.enums';

export interface PaymentInitializationContext {
  orderNumber: string;
  amount: number;
  currency: string;
  customerId: string;
}

export interface InitializedPaymentDescriptor {
  provider: PaymentProviderEnum;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  currency: string;
  providerReference: string | null;
}

export interface PaymentProviderAdapter {
  readonly providerCode: PaymentProviderEnum;
  supportsMethod(method: string): boolean;
  validateEligibility(amount: number, currency: string): Promise<void>;
  initializeOrderPayment(
    ctx: PaymentInitializationContext,
  ): Promise<InitializedPaymentDescriptor>;
}
