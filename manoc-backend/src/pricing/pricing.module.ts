import { Module } from '@nestjs/common';
import { CustomizationModule } from '../customization/customization.module';
import { PricingEngineService } from './pricing-engine.service';
import { PricingController } from './pricing.controller';
import { PricingService } from './pricing.service';

@Module({
  imports: [CustomizationModule],
  controllers: [PricingController],
  providers: [PricingEngineService, PricingService],
  exports: [PricingEngineService, PricingService],
})
export class PricingModule {}
