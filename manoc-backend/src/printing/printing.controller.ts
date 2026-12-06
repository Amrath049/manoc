import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import {
  CreatePrintProfileDto,
  CreatePrintSizeDto,
  CreatePrintZoneDto,
  UpdatePrintProfileDto,
  UpdatePrintSizeDto,
  UpdatePrintZoneDto,
} from './dto/printing.dto';
import { PrintingService } from './printing.service';

@ApiTags('Admin Printing Configuration')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin')
export class PrintingController {
  constructor(private readonly printingService: PrintingService) {}

  @Get('print-profiles')
  @ApiOperation({ summary: 'List all printing profiles' })
  async getProfiles() {
    const data = await this.printingService.findAllProfiles();
    return { data, message: 'Print profiles retrieved' };
  }

  @Post('print-profiles')
  @ApiOperation({ summary: 'Create printing profile' })
  async createProfile(@Body() dto: CreatePrintProfileDto, @CurrentUser() user: AuthenticatedUser) {
    const data = await this.printingService.createProfile(dto, user.id);
    return { data, message: 'Print profile created' };
  }

  @Patch('print-profiles/:id')
  @ApiOperation({ summary: 'Update printing profile' })
  async updateProfile(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePrintProfileDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.printingService.updateProfile(id, dto, user.id);
    return { data, message: 'Print profile updated' };
  }

  @Get('print-zones')
  @ApiOperation({ summary: 'List all print zones' })
  async getZones() {
    const data = await this.printingService.findAllZones();
    return { data, message: 'Print zones retrieved' };
  }

  @Post('print-zones')
  @ApiOperation({ summary: 'Create print zone' })
  async createZone(@Body() dto: CreatePrintZoneDto, @CurrentUser() user: AuthenticatedUser) {
    const data = await this.printingService.createZone(dto, user.id);
    return { data, message: 'Print zone created' };
  }

  @Patch('print-zones/:id')
  @ApiOperation({ summary: 'Update print zone' })
  async updateZone(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePrintZoneDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.printingService.updateZone(id, dto, user.id);
    return { data, message: 'Print zone updated' };
  }

  @Get('print-sizes')
  @ApiOperation({ summary: 'List all print sizes' })
  async getSizes() {
    const data = await this.printingService.findAllSizes();
    return { data, message: 'Print sizes retrieved' };
  }

  @Post('print-sizes')
  @ApiOperation({ summary: 'Create print size' })
  async createSize(@Body() dto: CreatePrintSizeDto, @CurrentUser() user: AuthenticatedUser) {
    const data = await this.printingService.createSize(dto, user.id);
    return { data, message: 'Print size created' };
  }

  @Patch('print-sizes/:id')
  @ApiOperation({ summary: 'Update print size' })
  async updateSize(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePrintSizeDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.printingService.updateSize(id, dto, user.id);
    return { data, message: 'Print size updated' };
  }
}
