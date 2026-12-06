import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { CreateAddressDto, UpdateAddressDto } from './dto/address.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get authenticated user profile' })
  async getMe(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.usersService.findSafeById(user.id);
    return { data, message: 'Profile retrieved successfully' };
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update authenticated user profile and notification preferences' })
  async updateMe(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateProfileDto) {
    const data = await this.usersService.updateProfile(user.id, dto);
    return { data, message: 'Profile updated successfully' };
  }

  @Get('me/addresses')
  @ApiOperation({ summary: 'List saved delivery addresses for current user' })
  async listAddresses(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.usersService.listAddresses(user.id);
    return { data, message: 'Addresses retrieved successfully' };
  }

  @Post('me/addresses')
  @ApiOperation({ summary: 'Create a saved delivery address' })
  async createAddress(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateAddressDto) {
    const data = await this.usersService.createAddress(user.id, dto);
    return { data, message: 'Address saved successfully' };
  }

  @Patch('me/addresses/:id')
  @ApiOperation({ summary: 'Update a saved delivery address' })
  async updateAddress(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAddressDto,
  ) {
    const data = await this.usersService.updateAddress(user.id, id, dto);
    return { data, message: 'Address updated successfully' };
  }

  @Delete('me/addresses/:id')
  @ApiOperation({ summary: 'Delete a saved delivery address' })
  async deleteAddress(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const data = await this.usersService.deleteAddress(user.id, id);
    return { data, message: 'Address deleted successfully' };
  }
}
