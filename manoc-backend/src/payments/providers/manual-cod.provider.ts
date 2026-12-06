import { BadRequestException, Injectable } from '@nestjs/common';
import {
  PaymentMethod,
  PaymentProvider as PaymentProviderEnum,
  PaymentStatus,
} from '../../common/enums/domain.enums';
import { SettingsService } from '../../settings/settings.service';
import {
  InitializedPaymentDescriptor,
  PaymentInitializationContext,
  PaymentProviderAdapter,
} from '../interfaces/payment-provider.interface';

@Injectable()
export class ManualCodProvider implements PaymentProviderAdapter {
  readonly providerCode = PaymentProviderEnum.MANUAL_COD;

  constructor(private readonly settingsService: SettingsService) {}

  supportsMethod(method: string): boolean {
    return method === PaymentMethod.COD;
  }

  async validateEligibility(amount: number, currency: string): Promise<void> {
    if (currency !== 'INR') {
      throw new BadRequestException('Cash on Delivery is supported only for INR orders');
    }
    const settings = await this.settingsService.getPublicSettings();
    if (!settings.cod.enabled) {
      throw new BadRequestException('Cash on Delivery is currently disabled');
    }
    if (amount > settings.cod.maxOrderValue) {
      throw new BadRequestException(
        `Cash on Delivery is available up to ₹${settings.cod.maxOrderValue.toLocaleString('en-IN')}. Current total is ₹${amount.toLocaleString('en-IN')}.`,
      );
    }
  }

  async initializeOrderPayment(
    ctx: PaymentInitializationContext,
  ): Promise<InitializedPaymentDescriptor> {
    await this.validateEligibility(ctx.amount, ctx.currency);
    return {
      provider: PaymentProviderEnum.MANUAL_COD,
      method: PaymentMethod.COD,
      status: PaymentStatus.PENDING,
      amount: ctx.amount,
      currency: ctx.currency,
      providerReference: `COD-${ctx.orderNumber}`,
    };
  }
}
