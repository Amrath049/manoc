import { Body, Controller, Get, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { CustomizationService } from './customization.service';
import { UpsertProductCustomizationDto } from './dto/customization.dto';

@ApiTags('Customization Configuration')
@Controller()
export class CustomizationController {
  constructor(private readonly customizationService: CustomizationService) {}

  @Public()
  @Get('products/:id/customization-config')
  @ApiOperation({ summary: 'Get active product customization configuration, zones, and sizes' })
  async getPublicConfig(@Param('id', ParseUUIDPipe) productId: string) {
    const data = await this.customizationService.getPublicConfig(productId);
    return { data, message: 'Customization configuration retrieved' };
  }

  @Public()
  @Get('products/:id/print-zones')
  @ApiOperation({ summary: 'Get enabled print zones for an active product' })
  async getPublicZones(@Param('id', ParseUUIDPipe) productId: string) {
    const data = await this.customizationService.getPublicZones(productId);
    return { data, message: 'Print zones retrieved' };
  }

  @Public()
  @Get('products/:id/print-sizes')
  @ApiOperation({ summary: 'Get enabled print sizes for an active product' })
  async getPublicSizes(@Param('id', ParseUUIDPipe) productId: string) {
    const data = await this.customizationService.getPublicSizes(productId);
    return { data, message: 'Print sizes retrieved' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Get('admin/customization-configs')
  @ApiOperation({ summary: 'Admin: list product customization configurations' })
  async getAdminConfigs() {
    const data = await this.customizationService.findAdminAll();
    return { data, message: 'Customization configurations retrieved' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Put('admin/products/:id/customization-config')
  @ApiOperation({ summary: 'Admin: update product customization config, zones, sizes, and compatible designs' })
  async upsertProductConfig(
    @Param('id', ParseUUIDPipe) productId: string,
    @Body() dto: UpsertProductCustomizationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.customizationService.upsertProductConfig(productId, dto, user.id);
    return { data, message: 'Customization configuration saved' };
  }
}
