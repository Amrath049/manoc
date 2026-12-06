import { BadRequestException, Injectable } from '@nestjs/common';
import { PaymentMethod } from '../common/enums/domain.enums';
import {
  InitializedPaymentDescriptor,
  PaymentInitializationContext,
  PaymentProviderAdapter,
} from './interfaces/payment-provider.interface';
import { ManualCodProvider } from './providers/manual-cod.provider';

@Injectable()
export class PaymentsService {
  private readonly providers: PaymentProviderAdapter[];

  constructor(private readonly codProvider: ManualCodProvider) {
    this.providers = [this.codProvider];
  }

  resolveProvider(method: string): PaymentProviderAdapter {
    const adapter = this.providers.find((p) => p.supportsMethod(method));
    if (!adapter) {
      throw new BadRequestException(`Payment method "${method}" is not enabled yet`);
    }
    return adapter;
  }

  async validateMethodEligibility(
    method: string = PaymentMethod.COD,
    amount: number,
    currency: string = 'INR',
  ): Promise<void> {
    const provider = this.resolveProvider(method);
    await provider.validateEligibility(amount, currency);
  }

  async initializeOrderPayment(
    method: string = PaymentMethod.COD,
    ctx: PaymentInitializationContext,
  ): Promise<InitializedPaymentDescriptor> {
    const provider = this.resolveProvider(method);
    return provider.initializeOrderPayment(ctx);
  }
}
