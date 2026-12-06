import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import {
  CreateVariantDto,
  GenerateVariantsDto,
  SyncAttributesDto,
  UpdateVariantDto,
  VariantQueryDto,
} from './dto/variant.dto';
import { ProductVariantsService } from './product-variants.service';

@ApiTags('Product Variants & Attributes')
@Controller()
export class ProductVariantsController {
  constructor(private readonly variantsService: ProductVariantsService) {}

  @Public()
  @Get('products/:id/variants')
  @ApiOperation({ summary: 'List active variants for a product' })
  async getPublicProductVariants(@Param('id', ParseUUIDPipe) productId: string) {
    const data = await this.variantsService.findPublicByProduct(productId);
    return { data, message: 'Variants retrieved successfully' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Put('admin/products/:id/attributes')
  @ApiOperation({ summary: 'Admin: sync product attributes and values' })
  async syncAttributes(
    @Param('id', ParseUUIDPipe) productId: string,
    @Body() dto: SyncAttributesDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.variantsService.syncAttributes(productId, dto, user.id);
    return { data, message: 'Product attributes updated' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Post('admin/products/:id/variants/generate')
  @ApiOperation({ summary: 'Admin: generate missing valid variant combinations from attributes' })
  async generateVariants(
    @Param('id', ParseUUIDPipe) productId: string,
    @Body() dto: GenerateVariantsDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.variantsService.generateVariants(productId, dto, user.id);
    return { data, message: 'Variants generated' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Get('admin/variants')
  @ApiOperation({ summary: 'Admin: list paginated variants across all products' })
  async getAdminVariants(@Query() query: VariantQueryDto) {
    const result = await this.variantsService.findAdminAll(query);
    return { ...result, message: 'Admin variants retrieved' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Post('admin/variants')
  @ApiOperation({ summary: 'Admin: create a variant' })
  async createVariant(@Body() dto: CreateVariantDto, @CurrentUser() user: AuthenticatedUser) {
    const data = await this.variantsService.createVariant(dto, user.id);
    return { data, message: 'Variant created' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Patch('admin/variants/:id')
  @ApiOperation({ summary: 'Admin: update variant SKU, price, stock, or active status' })
  async updateVariant(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateVariantDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.variantsService.updateVariant(id, dto, user.id);
    return { data, message: 'Variant updated' };
  }
}
