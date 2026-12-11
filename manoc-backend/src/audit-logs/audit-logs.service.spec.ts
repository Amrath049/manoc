import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../database/prisma.service';
import { AuditLogsService } from './audit-logs.service';

describe('AuditLogsService', () => {
  let service: AuditLogsService;
  let prisma: {
    auditLog: {
      create: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      findUnique: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      auditLog: {
        create: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        findUnique: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [AuditLogsService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get(AuditLogsService);
  });

  it('redacts sensitive credentials and tokens before persisting audit payloads', async () => {
    await service.record({
      actorUserId: 'admin-1',
      action: 'ADMIN_USER_CREATED',
      entityType: 'User',
      entityId: 'user-99',
      afterData: {
        email: 'staff@manoc.in',
        passwordHash: '$2b$12$secretHashValue',
        refreshToken: 'opaque-refresh-token',
        nested: { accessToken: 'jwt-token', ok: true },
      },
    });

    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        afterData: {
          email: 'staff@manoc.in',
          nested: { ok: true },
        },
      }),
    });
  });

  it('throws NotFoundException when inspecting unknown audit log id', async () => {
    prisma.auditLog.findUnique.mockResolvedValue(null);

    await expect(service.findAdminOne('00000000-0000-4000-8000-000000000000')).rejects.toThrow(
      NotFoundException,
    );
  });
});
