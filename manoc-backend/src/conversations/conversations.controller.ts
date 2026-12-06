import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { ConversationsService } from './conversations.service';
import {
  AdminConversationQueryDto,
  MessageQueryDto,
  SendMessageDto,
} from './dto/conversation.dto';

@ApiTags('Conversations & Messaging')
@ApiBearerAuth()
@Controller()
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @Get('conversations/my')
  @ApiOperation({ summary: 'Customer: list my conversations' })
  async getMyConversations(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.conversationsService.listCustomerConversations(user.id);
    return { data, message: 'Conversations retrieved successfully' };
  }

  @Get('conversations/:id/messages')
  @ApiOperation({ summary: 'Customer: poll or load messages in an owned conversation' })
  async getCustomerMessages(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: MessageQueryDto,
  ) {
    const data = await this.conversationsService.getMessages(id, user, query);
    return { data, message: 'Messages retrieved successfully' };
  }

  @Post('conversations/:id/messages')
  @ApiOperation({ summary: 'Customer: send a message or attachment in an owned conversation' })
  async sendCustomerMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendMessageDto,
  ) {
    const data = await this.conversationsService.sendMessage(id, user, dto);
    return { data, message: 'Message sent successfully' };
  }

  @Roles(UserRole.ADMIN)
  @Get('admin/conversations')
  @ApiOperation({ summary: 'Admin: list customer conversations with unread counts' })
  async getAdminConversations(@Query() query: AdminConversationQueryDto) {
    const data = await this.conversationsService.listAdminConversations(query);
    return { data, message: 'Admin conversations retrieved' };
  }

  @Roles(UserRole.ADMIN)
  @Get('admin/conversations/:id/messages')
  @ApiOperation({ summary: 'Admin: load or poll messages for any conversation' })
  async getAdminMessages(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: MessageQueryDto,
  ) {
    const data = await this.conversationsService.getMessages(id, user, query);
    return { data, message: 'Admin messages retrieved' };
  }

  @Roles(UserRole.ADMIN)
  @Post('admin/conversations/:id/messages')
  @ApiOperation({ summary: 'Admin: reply to customer conversation' })
  async sendAdminMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendMessageDto,
  ) {
    const data = await this.conversationsService.sendMessage(id, user, dto);
    return { data, message: 'Admin message sent' };
  }
}
