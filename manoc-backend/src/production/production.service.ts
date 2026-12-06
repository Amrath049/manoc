import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  FulfillmentStatus,
  ProductionStatus,
  UserRole,
} from '../common/enums/domain.enums';
import { PrismaService } from '../database/prisma.service';
import { AdminProductionQueryDto, UpdateProductionJobDto } from './dto/production.dto';

const STAGE_LIST = [
  ProductionStatus.QUEUED,
  ProductionStatus.DESIGN_REVIEW,
  ProductionStatus.READY_FOR_PRINT,
  ProductionStatus.PRINTING,
  ProductionStatus.QUALITY_CHECK,
  ProductionStatus.COMPLETED,
];

@Injectable()
export class ProductionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async listJobs(query: AdminProductionQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const search = query.search?.trim();

    const where: Prisma.ProductionJobWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.priority ? { priority: query.priority } : {}),
      ...(search
        ? {
            order: {
              OR: [
                { orderNumber: { contains: search, mode: 'insensitive' } },
                { customer: { name: { contains: search, mode: 'insensitive' } } },
              ],
            },
          }
        : {}),
    };

    const [items, total, grouped] = await Promise.all([
      this.prisma.productionJob.findMany({
        where,
        orderBy: [{ priority: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          assignedTo: { select: { id: true, name: true, email: true } },
          order: {
            select: {
              id: true,
              orderNumber: true,
              source: true,
              status: true,
              fulfillmentStatus: true,
              createdAt: true,
              customer: { select: { id: true, name: true, email: true } },
              items: {
                select: {
                  id: true,
                  productNameSnapshot: true,
                  variantSkuSnapshot: true,
                  quantity: true,
                  designSelectionsSnapshot: true,
                  designPlacementsSnapshot: true,
                  printZonesSnapshot: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.productionJob.count({ where }),
      this.prisma.productionJob.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
    ]);

    const stageCounts = Object.fromEntries(STAGE_LIST.map((s) => [s, 0])) as Record<string, number>;
    for (const row of grouped) {
      stageCounts[row.status] = row._count._all;
    }

    return {
      items,
      stageCounts,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getJob(id: string) {
    const job = await this.prisma.productionJob.findUnique({
      where: { id },
      include: {
        assignedTo: { select: { id: true, name: true, email: true } },
        order: {
          include: {
            customer: { select: { id: true, name: true, email: true, phone: true } },
            items: true,
            enquiry: {
              select: {
                id: true,
                enquiryNumber: true,
                artworkAssets: {
                  include: {
                    originalFileAsset: {
                      select: { id: true, originalFilename: true, mimeType: true, size: true },
                    },
                  },
                },
              },
            },
            shipments: { orderBy: { createdAt: 'desc' } },
          },
        },
      },
    });

    if (!job) {
      throw new NotFoundException('Production job not found');
    }
    return job;
  }

  async updateJob(adminUserId: string, id: string, dto: UpdateProductionJobDto) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.productionJob.findUnique({
        where: { id },
        include: { order: { select: { id: true, status: true, fulfillmentStatus: true } } },
      });
      if (!existing) {
        throw new NotFoundException('Production job not found');
      }

      if (dto.assignedToUserId) {
        const assignee = await tx.user.findUnique({
          where: { id: dto.assignedToUserId },
          select: { id: true, role: true, isActive: true },
        });
        if (!assignee || assignee.role !== UserRole.ADMIN || !assignee.isActive) {
          throw new BadRequestException('Assignee must be an active ADMIN user');
        }
      }

      const nextStatus = dto.status ?? existing.status;
      const now = new Date();
      let startedAt = existing.startedAt;
      let completedAt = existing.completedAt;

      if (!startedAt && nextStatus !== ProductionStatus.QUEUED) {
        startedAt = now;
      }
      if (nextStatus === ProductionStatus.COMPLETED && !completedAt) {
        completedAt = now;
      } else if (nextStatus !== ProductionStatus.COMPLETED) {
        completedAt = null;
      }

      let dueAt = existing.dueAt;
      if (dto.dueAt !== undefined) {
        if (dto.dueAt === null) {
          dueAt = null;
        } else {
          const parsed = new Date(dto.dueAt);
          if (Number.isNaN(parsed.getTime())) {
            throw new BadRequestException('Invalid dueAt timestamp');
          }
          dueAt = parsed;
        }
      }

      const updated = await tx.productionJob.update({
        where: { id },
        data: {
          status: nextStatus,
          ...(dto.priority ? { priority: dto.priority } : {}),
          ...(dto.assignedToUserId !== undefined
            ? { assignedToUserId: dto.assignedToUserId }
            : {}),
          ...(dto.checklist !== undefined
            ? { checklist: dto.checklist as unknown as Prisma.InputJsonValue }
            : {}),
          dueAt,
          startedAt,
          completedAt,
          ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
        },
        include: {
          assignedTo: { select: { id: true, name: true, email: true } },
        },
      });

      if (dto.syncOrderFulfillment !== false && existing.order.status !== 'CANCELLED') {
        if (
          nextStatus === ProductionStatus.COMPLETED &&
          existing.order.fulfillmentStatus !== FulfillmentStatus.SHIPPED &&
          existing.order.fulfillmentStatus !== FulfillmentStatus.DELIVERED
        ) {
          await tx.order.update({
            where: { id: existing.orderId },
            data: { fulfillmentStatus: FulfillmentStatus.READY_TO_SHIP },
          });
        } else if (
          nextStatus !== ProductionStatus.QUEUED &&
          nextStatus !== ProductionStatus.COMPLETED &&
          existing.order.fulfillmentStatus === FulfillmentStatus.UNFULFILLED
        ) {
          await tx.order.update({
            where: { id: existing.orderId },
            data: { fulfillmentStatus: FulfillmentStatus.IN_PRODUCTION },
          });
        }
      }

      await this.auditLogs.record(
        {
          actorUserId: adminUserId,
          action: 'PRODUCTION_JOB_UPDATED',
          entityType: 'ProductionJob',
          entityId: id,
          beforeData: { status: existing.status, priority: existing.priority },
          afterData: { status: updated.status, priority: updated.priority },
        },
        tx,
      );

      return updated;
    });
  }
}
