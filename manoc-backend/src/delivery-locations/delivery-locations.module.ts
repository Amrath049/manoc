import { Module } from '@nestjs/common';
import { DeliveryGeometryService } from './delivery-geometry.service';
import { DeliveryLocationsController } from './delivery-locations.controller';
import { DeliveryLocationsService } from './delivery-locations.service';

@Module({
  controllers: [DeliveryLocationsController],
  providers: [DeliveryGeometryService, DeliveryLocationsService],
  exports: [DeliveryLocationsService, DeliveryGeometryService],
})
export class DeliveryLocationsModule {}
