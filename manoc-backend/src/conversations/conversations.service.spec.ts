import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  FileCategory,
  MessageType,
  UploadStatus,
  UserRole,
} from '../common/enums/domain.enums';
import { PrismaService } from '../database/prisma.service';
import { ConversationsService } from './conversations.service';

describe('ConversationsService', () => {
  let service: ConversationsService;
  let prisma: {
    conversation: { findUnique: jest.Mock; update: jest.Mock };
    message: { findMany: jest.Mock; updateMany: jest.Mock; create: jest.Mock; count: jest.Mock };
    fileAsset: { findUnique: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      conversation: { findUnique: jest.fn(), update: jest.fn() },
      message: {
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      fileAsset: { findUnique: jest.fn() },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConversationsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(ConversationsService);
  });

  it('rejects another customer reading a conversation they do not own', async () => {
    prisma.conversation.findUnique.mockResolvedValue({
      id: 'conv-1',
      customerId: 'user-owner',
      status: 'OPEN',
      customer: { id: 'user-owner', name: 'Owner', email: 'owner@example.com' },
      enquiry: null,
      order: null,
    });

    await expect(
      service.getMessages(
        'conv-1',
        { id: 'user-other', name: 'Other', email: 'other@example.com', role: UserRole.CUSTOMER, adminSubRole: null },
        { limit: 50 },
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('marks incoming unread messages as read when fetched', async () => {
    prisma.conversation.findUnique.mockResolvedValue({
      id: 'conv-1',
      customerId: 'user-1',
      status: 'OPEN',
      customer: { id: 'user-1', name: 'Aarav', email: 'aarav@example.com' },
      enquiry: null,
      order: null,
    });
    prisma.message.findMany.mockResolvedValue([
      { id: 'msg-1', content: 'Hello', messageType: MessageType.TEXT },
    ]);

    const res = await service.getMessages(
      'conv-1',
      { id: 'user-1', name: 'Aarav', email: 'aarav@example.com', role: UserRole.CUSTOMER, adminSubRole: null },
      { limit: 50 },
    );

    expect(res.messages).toHaveLength(1);
    expect(prisma.message.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          conversationId: 'conv-1',
          readAt: null,
          senderId: { not: 'user-1' },
        }),
      }),
    );
  });

  it('rejects unconfirmed or foreign file attachments on sendMessage', async () => {
    prisma.conversation.findUnique.mockResolvedValue({
      id: 'conv-1',
      customerId: 'user-1',
      status: 'OPEN',
      customer: { id: 'user-1', name: 'Aarav', email: 'aarav@example.com' },
      enquiry: null,
      order: null,
    });

    prisma.fileAsset.findUnique.mockResolvedValue({
      id: 'file-1',
      ownerId: 'user-1',
      uploadStatus: UploadStatus.PENDING,
      category: FileCategory.MESSAGE_ATTACHMENT,
    });

    await expect(
      service.sendMessage(
        'conv-1',
        { id: 'user-1', name: 'Aarav', email: 'aarav@example.com', role: UserRole.CUSTOMER, adminSubRole: null },
        { content: 'Check this', fileAssetId: 'file-1' },
      ),
    ).rejects.toThrow(BadRequestException);

    prisma.fileAsset.findUnique.mockResolvedValue({
      id: 'file-2',
      ownerId: 'another-user',
      uploadStatus: UploadStatus.UPLOADED,
      category: FileCategory.CUSTOMER_ARTWORK,
    });

    await expect(
      service.sendMessage(
        'conv-1',
        { id: 'user-1', name: 'Aarav', email: 'aarav@example.com', role: UserRole.CUSTOMER, adminSubRole: null },
        { content: 'Check this', fileAssetId: 'file-2' },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects oversized chat attachments and blocks uploads past 10 attachments per conversation', async () => {
    const customer = {
      id: 'user-1',
      name: 'Aarav',
      email: 'aarav@example.com',
      role: UserRole.CUSTOMER,
      adminSubRole: null,
    };
    prisma.conversation.findUnique.mockResolvedValue({
      id: 'conv-1',
      customerId: 'user-1',
      status: 'OPEN',
      customer: { id: 'user-1', name: 'Aarav', email: 'aarav@example.com' },
      enquiry: { id: 'enq-1', enquiryNumber: 'ENQ-1', status: 'SUBMITTED', enquiryType: 'CUSTOM_DESIGN' },
      order: null,
    });

    prisma.fileAsset.findUnique.mockResolvedValue({
      id: 'file-big',
      ownerId: 'user-1',
      uploadStatus: UploadStatus.UPLOADED,
      category: FileCategory.MESSAGE_ATTACHMENT,
      size: 3 * 1024 * 1024,
    });

    await expect(
      service.sendMessage('conv-1', customer, { content: 'Large file', fileAssetId: 'file-big' }),
    ).rejects.toThrow(BadRequestException);

    prisma.fileAsset.findUnique.mockResolvedValue({
      id: 'file-ok',
      ownerId: 'user-1',
      uploadStatus: UploadStatus.UPLOADED,
      category: FileCategory.MESSAGE_ATTACHMENT,
      size: 500 * 1024,
    });
    prisma.message.count.mockResolvedValueOnce(10);

    await expect(
      service.sendMessage('conv-1', customer, { content: '11th attachment', fileAssetId: 'file-ok' }),
    ).rejects.toThrow(BadRequestException);
  });
});
