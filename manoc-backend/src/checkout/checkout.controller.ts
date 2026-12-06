import { Body, Controller, Headers, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { CheckoutService } from './checkout.service';
import { PlaceOrderDto, ValidateCheckoutDto } from './dto/checkout.dto';

@ApiTags('Checkout')
@ApiBearerAuth()
@Controller('checkout')
export class CheckoutController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Post('validate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Validate cart, stock, customization rules, address & COD limits' })
  async validate(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ValidateCheckoutDto,
  ) {
    const data = await this.checkoutService.validateCheckout(user.id, dto);
    return { data, message: 'Checkout validation succeeded' };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Unique key (UUID) preventing duplicate orders on retry',
  })
  @ApiOperation({ summary: 'Atomically place COD order with stock reservation & idempotency' })
  async placeOrder(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: PlaceOrderDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    const data = await this.checkoutService.placeOrder(user.id, dto, idempotencyKey);
    return { data, message: 'Order placed successfully' };
  }
}
