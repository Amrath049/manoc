import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { CreateProductDto, ProductQueryDto, UpdateProductDto } from './dto/product.dto';
import { ProductsService } from './products.service';

@ApiTags('Products')
@Controller()
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Public()
  @Get('products')
  @ApiOperation({ summary: 'List paginated active products for storefront' })
  async getPublicProducts(@Query() query: ProductQueryDto) {
    const result = await this.productsService.findPublicAll(query);
    return { ...result, message: 'Products retrieved successfully' };
  }

  @Public()
  @Get('products/:slug')
  @ApiOperation({ summary: 'Get active product details by slug' })
  async getPublicProduct(@Param('slug') slug: string) {
    const data = await this.productsService.findPublicBySlug(slug);
    return { data, message: 'Product retrieved successfully' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Get('admin/products')
  @ApiOperation({ summary: 'Admin: list paginated products' })
  async getAdminProducts(@Query() query: ProductQueryDto) {
    const result = await this.productsService.findAdminAll(query);
    return { ...result, message: 'Admin products retrieved' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Post('admin/products')
  @ApiOperation({ summary: 'Admin: create product' })
  async createProduct(@Body() dto: CreateProductDto, @CurrentUser() user: AuthenticatedUser) {
    const data = await this.productsService.create(dto, user.id);
    return { data, message: 'Product created successfully' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Get('admin/products/:id')
  @ApiOperation({ summary: 'Admin: get product details with variants & customization' })
  async getAdminProduct(@Param('id', ParseUUIDPipe) id: string) {
    const data = await this.productsService.findAdminById(id);
    return { data, message: 'Admin product retrieved' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Patch('admin/products/:id')
  @ApiOperation({ summary: 'Admin: update product' })
  async updateProduct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.productsService.update(id, dto, user.id);
    return { data, message: 'Product updated successfully' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Delete('admin/products/:id')
  @ApiOperation({ summary: 'Admin: archive product' })
  async archiveProduct(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.productsService.archive(id, user.id);
    return { data, message: 'Product archived successfully' };
  }
}
