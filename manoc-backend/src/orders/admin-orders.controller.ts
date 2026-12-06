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
  AddAdminOrderNoteDto,
  AdminOrderQueryDto,
  UpdateAdminOrderStatusDto,
  UpdateAdminPaymentStatusDto,
} from './dto/order.dto';
import { OrdersService } from './orders.service';

@ApiTags('Admin Orders')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/orders')
export class AdminOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @ApiOperation({ summary: 'List all orders for admin management' })
  listAdminOrders(@Query() query: AdminOrderQueryDto) {
    return this.ordersService.listAdminOrders(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get full admin order details' })
  getAdminOrder(@Param('id', ParseUUIDPipe) id: string) {
    return this.ordersService.getAdminOrder(id);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update order status with status history & inventory handling' })
  updateOrderStatus(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAdminOrderStatusDto,
  ) {
    return this.ordersService.updateAdminOrderStatus(admin.id, id, dto);
  }

  @Patch(':id/payment-status')
  @ApiOperation({ summary: 'Update manual COD or payment verification status' })
  updatePaymentStatus(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAdminPaymentStatusDto,
  ) {
    return this.ordersService.updateAdminPaymentStatus(admin.id, id, dto);
  }

  @Post(':id/notes')
  @ApiOperation({ summary: 'Append internal admin note to an order' })
  addInternalNote(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddAdminOrderNoteDto,
  ) {
    return this.ordersService.addAdminOrderNote(admin.id, admin.name, id, dto);
  }
}
