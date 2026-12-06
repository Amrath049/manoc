import { Module } from '@nestjs/common';
import { CustomizationValidationService } from './customization-validation.service';
import { CustomizationController } from './customization.controller';
import { CustomizationService } from './customization.service';

@Module({
  controllers: [CustomizationController],
  providers: [CustomizationService, CustomizationValidationService],
  exports: [CustomizationService, CustomizationValidationService],
})
export class CustomizationModule {}
