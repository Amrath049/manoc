import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { UpdateAdminSettingsDto } from './dto/settings.dto';
import { SettingsService } from './settings.service';

@ApiTags('Settings')
@Controller()
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Public()
  @Get('settings/public')
  @ApiOperation({ summary: 'Get public currency, shipping, COD, and contact configuration' })
  async getPublicSettings() {
    const data = await this.settingsService.getPublicSettings();
    return { data, message: 'Public settings retrieved' };
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Get('admin/settings')
  @ApiOperation({ summary: 'Get all platform settings for admin' })
  getAdminSettings() {
    return this.settingsService.getAdminSettings();
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @Patch('admin/settings')
  @ApiOperation({ summary: 'Update platform settings groups' })
  updateAdminSettings(
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: UpdateAdminSettingsDto,
  ) {
    return this.settingsService.updateAdminSettings(admin.id, dto);
  }
}
