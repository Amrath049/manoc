import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import {
  CalculatePricingDto,
  CreateBulkTierDto,
  CreatePricingRuleDto,
  UpdateBulkTierDto,
  UpdatePricingRuleDto,
} from './dto/pricing.dto';
import { PricingService } from './pricing.service';

@ApiTags('Pricing Engine')
@Controller()
export class PricingController {
  constructor(private readonly pricingService: PricingService) {}

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('pricing/calculate')
  @ApiOperation({ summary: 'Calculate server-authoritative item price & breakdown' })
  async calculate(@Body() dto: CalculatePricingDto) {
    const data = await this.pricingService.calculate(dto);
    return { data, message: 'Price calculated successfully' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Get('admin/pricing-rules')
  @ApiOperation({ summary: 'Admin: list all pricing rules' })
  async getRules() {
    const data = await this.pricingService.findAllRules();
    return { data, message: 'Pricing rules retrieved' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Post('admin/pricing-rules')
  @ApiOperation({ summary: 'Admin: create pricing rule' })
  async createRule(@Body() dto: CreatePricingRuleDto, @CurrentUser() user: AuthenticatedUser) {
    const data = await this.pricingService.createRule(dto, user.id);
    return { data, message: 'Pricing rule created' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Patch('admin/pricing-rules/:id')
  @ApiOperation({ summary: 'Admin: update pricing rule' })
  async updateRule(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePricingRuleDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.pricingService.updateRule(id, dto, user.id);
    return { data, message: 'Pricing rule updated' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Delete('admin/pricing-rules/:id')
  @ApiOperation({ summary: 'Admin: delete pricing rule' })
  async deleteRule(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    const data = await this.pricingService.deleteRule(id, user.id);
    return { data, message: 'Pricing rule deleted' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Get('admin/bulk-tiers')
  @ApiOperation({ summary: 'Admin: list bulk pricing tiers' })
  async getBulkTiers() {
    const data = await this.pricingService.findAllBulkTiers();
    return { data, message: 'Bulk pricing tiers retrieved' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Post('admin/bulk-tiers')
  @ApiOperation({ summary: 'Admin: create bulk pricing tier' })
  async createBulkTier(@Body() dto: CreateBulkTierDto, @CurrentUser() user: AuthenticatedUser) {
    const data = await this.pricingService.createBulkTier(dto, user.id);
    return { data, message: 'Bulk pricing tier created' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Patch('admin/bulk-tiers/:id')
  @ApiOperation({ summary: 'Admin: update bulk pricing tier' })
  async updateBulkTier(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBulkTierDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.pricingService.updateBulkTier(id, dto, user.id);
    return { data, message: 'Bulk pricing tier updated' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Delete('admin/bulk-tiers/:id')
  @ApiOperation({ summary: 'Admin: delete bulk pricing tier' })
  async deleteBulkTier(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.pricingService.deleteBulkTier(id, user.id);
    return { data, message: 'Bulk pricing tier deleted' };
  }
}
