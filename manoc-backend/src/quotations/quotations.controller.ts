import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import {
  AdminQuotationQueryDto,
  ConvertQuotationToOrderDto,
  CreateQuotationDto,
  RejectQuotationDto,
  ReviseQuotationDto,
  UpdateQuotationDto,
} from './dto/quotation.dto';
import { QuotationsService } from './quotations.service';

@Controller()
export class QuotationsController {
  constructor(private readonly quotationsService: QuotationsService) {}

  @Roles(UserRole.ADMIN)
  @Get('admin/quotations')
  listAdminQuotations(@Query() query: AdminQuotationQueryDto) {
    return this.quotationsService.listAdminQuotations(query);
  }

  @Roles(UserRole.ADMIN)
  @Post('admin/enquiries/:id/quotations')
  createDraftQuotation(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) enquiryId: string,
    @Body() dto: CreateQuotationDto,
  ) {
    return this.quotationsService.createDraftQuotation(admin.id, enquiryId, dto);
  }

  @Roles(UserRole.ADMIN)
  @Patch('admin/quotations/:id')
  updateDraftQuotation(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) quotationId: string,
    @Body() dto: UpdateQuotationDto,
  ) {
    return this.quotationsService.updateDraftQuotation(admin.id, quotationId, dto);
  }

  @Roles(UserRole.ADMIN)
  @Post('admin/quotations/:id/send')
  sendQuotation(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) quotationId: string,
  ) {
    return this.quotationsService.sendQuotation(admin.id, quotationId);
  }

  @Roles(UserRole.ADMIN)
  @Post('admin/quotations/:id/revise')
  reviseQuotation(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) quotationId: string,
    @Body() dto: ReviseQuotationDto,
  ) {
    return this.quotationsService.reviseQuotation(admin.id, quotationId, dto);
  }

  @Roles(UserRole.CUSTOMER, UserRole.ADMIN)
  @Get('quotations/my')
  listCustomerQuotations(@CurrentUser() user: AuthenticatedUser) {
    return this.quotationsService.listCustomerQuotations(user.id);
  }

  @Roles(UserRole.CUSTOMER, UserRole.ADMIN)
  @Get('quotations/:id')
  getCustomerQuotation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) quotationId: string,
  ) {
    return this.quotationsService.getCustomerQuotation(user.id, quotationId);
  }

  @Roles(UserRole.CUSTOMER, UserRole.ADMIN)
  @Post('quotations/:id/accept')
  acceptQuotation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) quotationId: string,
  ) {
    return this.quotationsService.acceptQuotation(user.id, quotationId);
  }

  @Roles(UserRole.CUSTOMER, UserRole.ADMIN)
  @Post('quotations/:id/reject')
  rejectQuotation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) quotationId: string,
    @Body() dto: RejectQuotationDto,
  ) {
    return this.quotationsService.rejectQuotation(user.id, quotationId, dto);
  }

  @Roles(UserRole.CUSTOMER, UserRole.ADMIN)
  @Post('orders/from-quotation/:quotationId')
  convertToOrder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('quotationId', ParseUUIDPipe) quotationId: string,
    @Body() dto: ConvertQuotationToOrderDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.quotationsService.convertAcceptedQuotationToOrder(
      user.id,
      quotationId,
      dto,
      idempotencyKey,
    );
  }
}
