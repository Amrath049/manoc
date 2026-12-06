import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { DesignsService } from './designs.service';
import { CreateDesignDto, DesignQueryDto, UpdateDesignDto } from './dto/design.dto';

@ApiTags('Design Library')
@Controller()
export class DesignsController {
  constructor(private readonly designsService: DesignsService) {}

  @Public()
  @Get('designs')
  @ApiOperation({ summary: 'List paginated active MANOC designs' })
  async getPublicDesigns(@Query() query: DesignQueryDto) {
    const result = await this.designsService.findPublicAll(query);
    return { ...result, message: 'Designs retrieved successfully' };
  }

  @Public()
  @Get('designs/:id')
  @ApiOperation({ summary: 'Get active MANOC design details' })
  async getPublicDesign(@Param('id', ParseUUIDPipe) id: string) {
    const data = await this.designsService.findPublicById(id);
    return { data, message: 'Design retrieved successfully' };
  }

  @Public()
  @Get('products/:id/compatible-designs')
  @ApiOperation({ summary: 'List active MANOC designs compatible with a product' })
  async getCompatibleDesigns(@Param('id', ParseUUIDPipe) productId: string) {
    const data = await this.designsService.findCompatibleForProduct(productId);
    return { data, message: 'Compatible designs retrieved' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Get('admin/designs')
  @ApiOperation({ summary: 'Admin: list all designs' })
  async getAdminDesigns(@Query() query: DesignQueryDto) {
    const result = await this.designsService.findAdminAll(query);
    return { ...result, message: 'Admin designs retrieved' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Post('admin/designs')
  @ApiOperation({ summary: 'Admin: create design' })
  async createDesign(@Body() dto: CreateDesignDto, @CurrentUser() user: AuthenticatedUser) {
    const data = await this.designsService.create(dto, user.id);
    return { data, message: 'Design created successfully' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Get('admin/designs/:id')
  @ApiOperation({ summary: 'Admin: get design details' })
  async getAdminDesign(@Param('id', ParseUUIDPipe) id: string) {
    const data = await this.designsService.findAdminById(id);
    return { data, message: 'Design retrieved successfully' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Patch('admin/designs/:id')
  @ApiOperation({ summary: 'Admin: update design' })
  async updateDesign(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDesignDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.designsService.update(id, dto, user.id);
    return { data, message: 'Design updated successfully' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Delete('admin/designs/:id')
  @ApiOperation({ summary: 'Admin: archive design' })
  async archiveDesign(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.designsService.archive(id, user.id);
    return { data, message: 'Design archived successfully' };
  }
}
