import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/domain.enums';
import { AuditLogsService } from './audit-logs.service';
import { AdminAuditLogQueryDto } from './dto/audit-log-query.dto';

@ApiTags('Admin Audit Logs')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/audit-logs')
export class AuditLogsController {
  constructor(private readonly auditLogsService: AuditLogsService) {}

  @Get()
  @ApiOperation({ summary: 'List immutable append-only audit log entries (read-only)' })
  findAll(@Query() query: AdminAuditLogQueryDto) {
    return this.auditLogsService.findAdminAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Inspect single audit log entry (read-only)' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.auditLogsService.findAdminOne(id);
  }
}
