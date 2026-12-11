import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  ACTIVE_ENQUIRY_STATUSES,
  ConversationStatus,
  FileCategory,
  MAX_CHAT_ATTACHMENTS_PER_CONVERSATION,
  MessageType,
  UploadStatus,
  UserRole,
} from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { PrismaService } from '../database/prisma.service';
import {
  AdminConversationQueryDto,
  MessageQueryDto,
  SendMessageDto,
} from './dto/conversation.dto';

@Injectable()
export class ConversationsService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertConversationAccess(conversationId: string, user: AuthenticatedUser) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        customer: { select: { id: true, name: true, email: true } },
        enquiry: { select: { id: true, enquiryNumber: true, status: true, enquiryType: true } },
        order: { select: { id: true, orderNumber: true, status: true } },
      },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    if (user.role !== UserRole.ADMIN && conversation.customerId !== user.id) {
      throw new NotFoundException('Conversation not found');
    }

    return conversation;
  }

  async listCustomerConversations(userId: string) {
    const rows = await this.prisma.conversation.findMany({
      where: { customerId: userId },
      orderBy: [{ lastMessageAt: 'desc' }, { updatedAt: 'desc' }],
      include: {
        enquiry: { select: { id: true, enquiryNumber: true, status: true, enquiryType: true } },
        order: { select: { id: true, orderNumber: true, status: true } },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { sender: { select: { id: true, name: true, role: true } } },
        },
      },
    });

    return rows.map((c) => ({
      id: c.id,
      status: c.status,
      lastMessageAt: c.lastMessageAt,
      enquiry: c.enquiry,
      order: c.order,
      lastMessage: c.messages[0] ?? null,
    }));
  }

  async listAdminConversations(query: AdminConversationQueryDto) {
    const where: Prisma.ConversationWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.search?.trim()
        ? {
            OR: [
              { customer: { name: { contains: query.search.trim(), mode: 'insensitive' } } },
              { customer: { email: { contains: query.search.trim(), mode: 'insensitive' } } },
              { enquiry: { enquiryNumber: { contains: query.search.trim(), mode: 'insensitive' } } },
              { order: { orderNumber: { contains: query.search.trim(), mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const rows = await this.prisma.conversation.findMany({
      where,
      orderBy: [{ lastMessageAt: 'desc' }, { updatedAt: 'desc' }],
      include: {
        customer: { select: { id: true, name: true, email: true } },
        enquiry: { select: { id: true, enquiryNumber: true, status: true, enquiryType: true } },
        order: { select: { id: true, orderNumber: true, status: true } },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { sender: { select: { id: true, name: true, role: true } } },
        },
        _count: {
          select: {
            messages: {
              where: {
                readAt: null,
                sender: { role: UserRole.CUSTOMER },
              },
            },
          },
        },
      },
    });

    return rows.map((c) => ({
      id: c.id,
      status: c.status,
      lastMessageAt: c.lastMessageAt,
      customer: c.customer,
      enquiry: c.enquiry,
      order: c.order,
      lastMessage: c.messages[0] ?? null,
      unreadCount: c._count.messages,
    }));
  }

  async getMessages(conversationId: string, user: AuthenticatedUser, query: MessageQueryDto) {
    const conversation = await this.assertConversationAccess(conversationId, user);

    const where: Prisma.MessageWhereInput = {
      conversationId,
      ...(query.after ? { createdAt: { gt: new Date(query.after) } } : {}),
    };

    const messages = await this.prisma.message.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      take: query.limit,
      include: {
        sender: { select: { id: true, name: true, role: true } },
        fileAsset: {
          select: { id: true, originalFilename: true, mimeType: true, size: true },
        },
      },
    });

    // Mark incoming unread messages from the opposite party as read
    await this.prisma.message.updateMany({
      where: {
        conversationId,
        readAt: null,
        senderId: { not: user.id },
      },
      data: { readAt: new Date() },
    });

    return {
      conversation: {
        id: conversation.id,
        status: conversation.status,
        customer: conversation.customer,
        enquiry: conversation.enquiry,
        order: conversation.order,
      },
      messages,
    };
  }

  async sendMessage(conversationId: string, user: AuthenticatedUser, dto: SendMessageDto) {
    const conversation = await this.assertConversationAccess(conversationId, user);

    if (dto.fileAssetId) {
      const asset = await this.prisma.fileAsset.findUnique({
        where: { id: dto.fileAssetId },
      });
      if (!asset || asset.uploadStatus !== UploadStatus.UPLOADED) {
        throw new BadRequestException('Attachment file must be uploaded and confirmed first');
      }
      if (
        asset.category !== FileCategory.MESSAGE_ATTACHMENT &&
        asset.category !== FileCategory.CUSTOMER_ARTWORK
      ) {
        throw new BadRequestException('Invalid file category for message attachment');
      }
      if (user.role !== UserRole.ADMIN) {
        if (asset.ownerId !== user.id) {
          throw new ForbiddenException('You do not own this attachment');
        }
        if (
          conversation.status === ConversationStatus.CLOSED ||
          (conversation.enquiry && !ACTIVE_ENQUIRY_STATUSES.includes(conversation.enquiry.status))
        ) {
          throw new BadRequestException(
            'Attachments are closed for completed, rejected, or cancelled enquiries',
          );
        }
        const maxChatBytes = 2 * 1024 * 1024;
        if (asset.size > maxChatBytes) {
          throw new BadRequestException('Chat attachments cannot exceed 2 MB');
        }
        const customerAttachmentCount = await this.prisma.message.count({
          where: {
            conversationId,
            senderId: user.id,
            fileAssetId: { not: null },
          },
        });
        if (customerAttachmentCount >= MAX_CHAT_ATTACHMENTS_PER_CONVERSATION) {
          throw new BadRequestException(
            `Maximum of ${MAX_CHAT_ATTACHMENTS_PER_CONVERSATION} attachments allowed per enquiry conversation`,
          );
        }
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const created = await tx.message.create({
        data: {
          conversationId,
          senderId: user.id,
          messageType: dto.fileAssetId ? MessageType.ATTACHMENT : MessageType.TEXT,
          content: dto.content.trim(),
          fileAssetId: dto.fileAssetId ?? null,
        },
        include: {
          sender: { select: { id: true, name: true, role: true } },
          fileAsset: {
            select: { id: true, originalFilename: true, mimeType: true, size: true },
          },
        },
      });

      await tx.conversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: now },
      });

      return created;
    });
  }
}
