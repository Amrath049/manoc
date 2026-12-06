import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  FulfillmentStatus,
  ProductionStatus,
  UserRole,
} from '../common/enums/domain.enums';
import { PrismaService } from '../database/prisma.service';
import { ProductionService } from './production.service';

describe('ProductionService', () => {
  let service: ProductionService;
  let prisma: {
    productionJob: { findUnique: jest.Mock; update: jest.Mock };
    user: { findUnique: jest.Mock };
    order: { update: jest.Mock };
    $transaction: jest.Mock;
  };
  let auditLogs: { record: jest.Mock };

  beforeEach(async () => {
    prisma = {
      productionJob: { findUnique: jest.fn(), update: jest.fn() },
      user: { findUnique: jest.fn() },
      order: { update: jest.fn() },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };
    auditLogs = { record: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductionService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditLogsService, useValue: auditLogs },
      ],
    }).compile();

    service = module.get(ProductionService);
  });

  it('rejects assigning a production job to a non-admin or inactive user', async () => {
    prisma.productionJob.findUnique.mockResolvedValue({
      id: 'job-1',
      orderId: 'ord-1',
      status: ProductionStatus.QUEUED,
      priority: 'NORMAL',
      startedAt: null,
      completedAt: null,
      dueAt: null,
      order: { id: 'ord-1', status: 'CONFIRMED', fulfillmentStatus: FulfillmentStatus.UNFULFILLED },
    });
    prisma.user.findUnique.mockResolvedValue({
      id: 'cust-1',
      role: UserRole.CUSTOMER,
      isActive: true,
    });

    await expect(
      service.updateJob('admin-1', 'job-1', { assignedToUserId: 'cust-1' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('sets completedAt and updates Order fulfillmentStatus to READY_TO_SHIP on COMPLETED', async () => {
    prisma.productionJob.findUnique.mockResolvedValue({
      id: 'job-1',
      orderId: 'ord-1',
      status: ProductionStatus.QUALITY_CHECK,
      priority: 'NORMAL',
      startedAt: new Date(Date.now() - 3600_000),
      completedAt: null,
      dueAt: null,
      order: { id: 'ord-1', status: 'PROCESSING', fulfillmentStatus: FulfillmentStatus.IN_PRODUCTION },
    });
    prisma.productionJob.update.mockResolvedValue({
      id: 'job-1',
      status: ProductionStatus.COMPLETED,
      priority: 'NORMAL',
      completedAt: new Date(),
    });

    const updated = await service.updateJob('admin-1', 'job-1', {
      status: ProductionStatus.COMPLETED,
    });

    expect(updated.status).toBe(ProductionStatus.COMPLETED);
    expect(prisma.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'ord-1' },
        data: { fulfillmentStatus: FulfillmentStatus.READY_TO_SHIP },
      }),
    );
    expect(auditLogs.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'PRODUCTION_JOB_UPDATED', entityId: 'job-1' }),
      prisma,
    );
  });
});
