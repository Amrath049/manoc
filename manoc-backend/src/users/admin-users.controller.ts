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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import {
  AdminCustomerQueryDto,
  CreateAdminUserDto,
  UpdateAdminUserDto,
  UpdateCustomerStatusDto,
} from './dto/admin-user.dto';
import { UsersService } from './users.service';

@ApiTags('Admin Customers & Team')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin')
export class AdminUsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('customers')
  @ApiOperation({ summary: 'List customer accounts with order & enquiry aggregates' })
  listCustomers(@Query() query: AdminCustomerQueryDto) {
    return this.usersService.listAdminCustomers(query);
  }

  @Get('customers/:id')
  @ApiOperation({ summary: 'Get customer profile, addresses, orders, and enquiries' })
  getCustomer(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.getAdminCustomer(id);
  }

  @Patch('customers/:id/status')
  @ApiOperation({ summary: 'Activate or deactivate customer account' })
  updateCustomerStatus(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCustomerStatusDto,
  ) {
    return this.usersService.updateCustomerStatus(admin.id, id, dto);
  }

  @Get('users/admins')
  @ApiOperation({ summary: 'List admin accounts and sub-roles' })
  listAdmins() {
    return this.usersService.listAdminUsers();
  }

  @Post('users/admins')
  @ApiOperation({ summary: 'Create a new admin team member' })
  createAdmin(@CurrentUser() admin: AuthenticatedUser, @Body() dto: CreateAdminUserDto) {
    return this.usersService.createAdminUser(admin.id, dto);
  }

  @Patch('users/admins/:id')
  @ApiOperation({ summary: 'Update admin role or active status' })
  updateAdmin(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAdminUserDto,
  ) {
    return this.usersService.updateAdminUser(admin.id, id, dto);
  }
}
