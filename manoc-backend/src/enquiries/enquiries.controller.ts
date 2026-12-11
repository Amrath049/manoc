import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { OptionalAuth } from '../common/decorators/optional-auth.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import {
  AdminEnquiryQueryDto,
  AssignEnquiryDto,
  CreateEnquiryDto,
  CustomerEnquiryQueryDto,
  ReviewArtworkDto,
  UpdateEnquiryStatusDto,
} from './dto/enquiry.dto';
import { EnquiriesService } from './enquiries.service';

@Controller()
export class EnquiriesController {
  constructor(private readonly enquiriesService: EnquiriesService) {}

  @OptionalAuth()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('enquiries')
  createEnquiry(
    @CurrentUser() user: AuthenticatedUser | null,
    @Body() dto: CreateEnquiryDto,
  ) {
    return this.enquiriesService.createEnquiry(user, dto);
  }

  @Roles(UserRole.CUSTOMER, UserRole.ADMIN)
  @Get('enquiries/my')
  listCustomerEnquiries(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: CustomerEnquiryQueryDto,
  ) {
    return this.enquiriesService.listCustomerEnquiries(user.id, query);
  }

  @Roles(UserRole.CUSTOMER, UserRole.ADMIN)
  @Get('enquiries/:id')
  getCustomerEnquiry(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.enquiriesService.getCustomerEnquiry(user.id, id);
  }

  @Roles(UserRole.ADMIN)
  @Get('admin/enquiries')
  listAdminEnquiries(@Query() query: AdminEnquiryQueryDto) {
    return this.enquiriesService.listAdminEnquiries(query);
  }

  @Roles(UserRole.ADMIN)
  @Get('admin/enquiries/:id')
  getAdminEnquiry(@Param('id', ParseUUIDPipe) id: string) {
    return this.enquiriesService.getAdminEnquiry(id);
  }

  @Roles(UserRole.ADMIN)
  @Patch('admin/enquiries/:id/status')
  updateStatus(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEnquiryStatusDto,
  ) {
    return this.enquiriesService.updateStatus(admin.id, id, dto);
  }

  @Roles(UserRole.ADMIN)
  @Patch('admin/enquiries/:id/assign')
  assignAdmin(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignEnquiryDto,
  ) {
    return this.enquiriesService.assignAdmin(admin.id, id, dto);
  }

  @Roles(UserRole.ADMIN)
  @Patch('admin/artwork/:artworkAssetId/review')
  reviewArtwork(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('artworkAssetId', ParseUUIDPipe) artworkAssetId: string,
    @Body() dto: ReviewArtworkDto,
  ) {
    return this.enquiriesService.reviewArtwork(admin.id, artworkAssetId, dto);
  }
}
