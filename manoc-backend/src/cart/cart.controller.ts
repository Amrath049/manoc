import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { CartService } from './cart.service';
import { AddCartItemDto, SyncCartDto, UpdateCartItemDto } from './dto/cart.dto';

@ApiTags('Cart')
@ApiBearerAuth()
@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  @ApiOperation({ summary: 'Get authenticated customer cart with live INR totals and stock checks' })
  async getCart(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.cartService.getCart(user.id);
    return { data, message: 'Cart retrieved successfully' };
  }

  @Post('items')
  @ApiOperation({ summary: 'Add product or predefined-design customized product to cart' })
  async addItem(@CurrentUser() user: AuthenticatedUser, @Body() dto: AddCartItemDto) {
    const data = await this.cartService.addItem(user.id, dto);
    return { data, message: 'Item added to cart' };
  }

  @Patch('items/:id')
  @ApiOperation({ summary: 'Update cart item quantity' })
  async updateItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCartItemDto,
  ) {
    const data = await this.cartService.updateItemQuantity(user.id, id, dto.quantity);
    return { data, message: 'Cart item updated' };
  }

  @Delete('items/:id')
  @ApiOperation({ summary: 'Remove cart item' })
  async removeItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const data = await this.cartService.removeItem(user.id, id);
    return { data, message: 'Cart item removed' };
  }

  @Post('sync')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Merge guest local cart items into authenticated database cart' })
  async syncCart(@CurrentUser() user: AuthenticatedUser, @Body() dto: SyncCartDto) {
    const data = await this.cartService.syncGuestItems(user.id, dto);
    return { data, message: 'Cart synchronized' };
  }
}
