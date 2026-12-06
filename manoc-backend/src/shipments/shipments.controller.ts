import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import {
  AdminShipmentQueryDto,
  CreateShipmentDto,
  UpdateShipmentDto,
} from './dto/shipment.dto';
import { ShipmentsService } from './shipments.service';

@ApiTags('Admin Shipments')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/shipments')
export class ShipmentsController {
  constructor(private readonly shipmentsService: ShipmentsService) {}

  @Get()
  @ApiOperation({ summary: 'List order shipments and COD dispatch tracking' })
  listShipments(@Query() query: AdminShipmentQueryDto) {
    return this.shipmentsService.listShipments(query);
  }

  @Post()
  @ApiOperation({ summary: 'Create shipment record and optionally mark order shipped' })
  createShipment(
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: CreateShipmentDto,
  ) {
    return this.shipmentsService.createShipment(admin.id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update shipment tracking, delivery status, or COD collection' })
  updateShipment(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateShipmentDto,
  ) {
    return this.shipmentsService.updateShipment(admin.id, id, dto);
  }
}
