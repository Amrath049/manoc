import { Module } from '@nestjs/common';
import { CustomizationModule } from '../customization/customization.module';
import { DeliveryLocationsModule } from '../delivery-locations/delivery-locations.module';
import { PaymentsModule } from '../payments/payments.module';
import { PricingModule } from '../pricing/pricing.module';
import { SettingsModule } from '../settings/settings.module';
import { CheckoutController } from './checkout.controller';
import { CheckoutService } from './checkout.service';

@Module({
  imports: [CustomizationModule, DeliveryLocationsModule, PricingModule, PaymentsModule, SettingsModule],
  controllers: [CheckoutController],
  providers: [CheckoutService],
  exports: [CheckoutService],
})
export class CheckoutModule {}
