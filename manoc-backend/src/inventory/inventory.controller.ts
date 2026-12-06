import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import {
  AdminInventoryQueryDto,
  CreateInventoryAdjustmentDto,
  InventoryMovementsQueryDto,
} from './dto/inventory.dto';
import { InventoryService } from './inventory.service';

@ApiTags('Admin Inventory')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get()
  @ApiOperation({ summary: 'List variant-level inventory with stock reservation summary' })
  listInventory(@Query() query: AdminInventoryQueryDto) {
    return this.inventoryService.listInventory(query);
  }

  @Get('movements')
  @ApiOperation({ summary: 'List inventory movement ledger' })
  listMovements(@Query() query: InventoryMovementsQueryDto) {
    return this.inventoryService.listMovements(query);
  }

  @Post('adjustments')
  @ApiOperation({ summary: 'Create manual stock adjustment with movement ledger entry' })
  createAdjustment(
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: CreateInventoryAdjustmentDto,
  ) {
    return this.inventoryService.createAdjustment(admin.id, dto);
  }
}
