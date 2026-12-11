import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/domain.enums';
import type { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import {
  CheckDeliveryLocationDto,
  CreateDeliveryLocationDto,
  ToggleDeliveryLocationStatusDto,
  UpdateDeliveryLocationDto,
  ValidateBoundaryDto,
} from './dto/delivery-location.dto';
import { DeliveryLocationsService } from './delivery-locations.service';

@ApiTags('Delivery Locations')
@Controller()
export class DeliveryLocationsController {
  constructor(private readonly deliveryLocationsService: DeliveryLocationsService) {}

  @Public()
  @Get('delivery-locations/active')
  async listPublicActive() {
    const data = await this.deliveryLocationsService.findPublicActiveSummary();
    return { data, message: 'Active delivery locations retrieved' };
  }

  @Public()
  @Post('delivery-locations/check')
  async checkLocation(@Body() dto: CheckDeliveryLocationDto) {
    const data = await this.deliveryLocationsService.checkAvailability(
      dto.latitude,
      dto.longitude,
    );
    return {
      data,
      message: data.message,
    };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Get('admin/delivery-locations')
  async listAdminAll() {
    const data = await this.deliveryLocationsService.findAdminAll();
    return { data, message: 'Delivery locations retrieved' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Get('admin/delivery-locations/:id')
  async findAdminOne(@Param('id') id: string) {
    const data = await this.deliveryLocationsService.findAdminOne(id);
    return { data, message: 'Delivery location retrieved' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Post('admin/delivery-locations/validate-boundary')
  async validateBoundary(@Body() dto: ValidateBoundaryDto) {
    const data = await this.deliveryLocationsService.validateBoundary(dto);
    return { data, message: data.message };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Post('admin/delivery-locations')
  async create(@Body() dto: CreateDeliveryLocationDto, @CurrentUser() user: AuthenticatedUser) {
    const data = await this.deliveryLocationsService.create(dto, user.id);
    return { data, message: 'Delivery location created successfully' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Patch('admin/delivery-locations/:id')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateDeliveryLocationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.deliveryLocationsService.update(id, dto, user.id);
    return { data, message: 'Delivery location updated successfully' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Patch('admin/delivery-locations/:id/status')
  async toggleStatus(
    @Param('id') id: string,
    @Body() dto: ToggleDeliveryLocationStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.deliveryLocationsService.toggleStatus(id, dto.isActive, user.id);
    return { data, message: 'Delivery location status updated' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Delete('admin/delivery-locations/:id')
  async remove(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    const data = await this.deliveryLocationsService.remove(id, user.id);
    return { data, message: 'Delivery location deleted' };
  }
}
