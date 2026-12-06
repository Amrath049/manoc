import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { CancelOrderDto, CustomerOrderQueryDto } from './dto/order.dto';
import { OrdersService } from './orders.service';

@ApiTags('Customer Orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get('my')
  @ApiOperation({ summary: 'Get paginated orders for current customer' })
  async getMyOrders(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: CustomerOrderQueryDto,
  ) {
    const result = await this.ordersService.findCustomerOrders(user.id, query);
    return { ...result, message: 'Orders retrieved successfully' };
  }

  @Get(':orderNumber')
  @ApiOperation({ summary: 'Get customer order details and tracking history' })
  async getMyOrder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orderNumber') orderNumber: string,
  ) {
    const data = await this.ordersService.findCustomerOrder(user.id, orderNumber);
    return { data, message: 'Order retrieved successfully' };
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel an eligible pending or confirmed order and release stock' })
  async cancelMyOrder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelOrderDto,
  ) {
    const data = await this.ordersService.cancelCustomerOrder(user.id, id, dto);
    return { data, message: 'Order cancelled successfully' };
  }
}
