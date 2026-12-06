import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';

@ApiTags('Categories')
@Controller()
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Public()
  @Get('categories')
  @ApiOperation({ summary: 'List active public categories' })
  async getPublicCategories() {
    const data = await this.categoriesService.findPublicAll();
    return { data, message: 'Categories retrieved successfully' };
  }

  @Public()
  @Get('categories/:slug')
  @ApiOperation({ summary: 'Get active category by slug' })
  async getPublicCategoryBySlug(@Param('slug') slug: string) {
    const data = await this.categoriesService.findPublicBySlug(slug);
    return { data, message: 'Category retrieved successfully' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Get('admin/categories')
  @ApiOperation({ summary: 'Admin: list all categories' })
  async getAdminCategories() {
    const data = await this.categoriesService.findAdminAll();
    return { data, message: 'Admin categories retrieved successfully' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Post('admin/categories')
  @ApiOperation({ summary: 'Admin: create category' })
  async createCategory(@Body() dto: CreateCategoryDto, @CurrentUser() user: AuthenticatedUser) {
    const data = await this.categoriesService.create(dto, user.id);
    return { data, message: 'Category created successfully' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Patch('admin/categories/:id')
  @ApiOperation({ summary: 'Admin: update category' })
  async updateCategory(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCategoryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.categoriesService.update(id, dto, user.id);
    return { data, message: 'Category updated successfully' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Delete('admin/categories/:id')
  @ApiOperation({ summary: 'Admin: delete empty category' })
  async deleteCategory(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.categoriesService.remove(id, user.id);
    return { data, message: 'Category deleted successfully' };
  }
}
