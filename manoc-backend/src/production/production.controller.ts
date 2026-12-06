import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { AdminProductionQueryDto, UpdateProductionJobDto } from './dto/production.dto';
import { ProductionService } from './production.service';

@ApiTags('Admin Production')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/production')
export class ProductionController {
  constructor(private readonly productionService: ProductionService) {}

  @Get()
  @ApiOperation({ summary: 'List 6-stage production jobs and stage counts' })
  listJobs(@Query() query: AdminProductionQueryDto) {
    return this.productionService.listJobs(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get production job details with artwork & placement specifications' })
  getJob(@Param('id', ParseUUIDPipe) id: string) {
    return this.productionService.getJob(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Advance production stage, assign staff, or update checklist' })
  updateJob(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductionJobDto,
  ) {
    return this.productionService.updateJob(admin.id, id, dto);
  }
}
