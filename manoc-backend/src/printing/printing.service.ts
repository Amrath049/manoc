import { Injectable, NotFoundException } from '@nestjs/common';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { MeasurementUnit, PrintingMethod, PrintSide } from '../common/enums/domain.enums';
import { slugify } from '../common/utils/slug.util';
import { PrismaService } from '../database/prisma.service';
import {
  CreatePrintProfileDto,
  CreatePrintSizeDto,
  CreatePrintZoneDto,
  UpdatePrintProfileDto,
  UpdatePrintSizeDto,
  UpdatePrintZoneDto,
} from './dto/printing.dto';

@Injectable()
export class PrintingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  findAllProfiles() {
    return this.prisma.printProfile.findMany({ orderBy: { name: 'asc' } });
  }

  async createProfile(dto: CreatePrintProfileDto, actorUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.printProfile.create({
        data: {
          name: dto.name.trim(),
          slug: slugify(dto.name),
          printingMethod: dto.printingMethod ?? PrintingMethod.DTF,
          description: dto.description?.trim() ?? null,
          isActive: dto.isActive ?? true,
        },
      });
      await this.auditLogs.record(
        {
          actorUserId,
          action: 'PRINT_PROFILE_CREATED',
          entityType: 'PrintProfile',
          entityId: created.id,
          afterData: created,
        },
        tx,
      );
      return created;
    });
  }

  async updateProfile(id: string, dto: UpdatePrintProfileDto, actorUserId: string) {
    const existing = await this.prisma.printProfile.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Print profile not found');

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.printProfile.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.printingMethod !== undefined ? { printingMethod: dto.printingMethod } : {}),
          ...(dto.description !== undefined ? { description: dto.description?.trim() ?? null } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
      await this.auditLogs.record(
        {
          actorUserId,
          action: 'PRINT_PROFILE_UPDATED',
          entityType: 'PrintProfile',
          entityId: id,
          beforeData: existing,
          afterData: updated,
        },
        tx,
      );
      return updated;
    });
  }

  findAllZones() {
    return this.prisma.printZone.findMany({ orderBy: { name: 'asc' } });
  }

  async createZone(dto: CreatePrintZoneDto, actorUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.printZone.create({
        data: {
          name: dto.name.trim(),
          slug: slugify(dto.name),
          side: dto.side ?? PrintSide.FRONT,
          description: dto.description?.trim() ?? null,
        },
      });
      await this.auditLogs.record(
        {
          actorUserId,
          action: 'PRINT_ZONE_CREATED',
          entityType: 'PrintZone',
          entityId: created.id,
          afterData: created,
        },
        tx,
      );
      return created;
    });
  }

  async updateZone(id: string, dto: UpdatePrintZoneDto, actorUserId: string) {
    const existing = await this.prisma.printZone.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Print zone not found');

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.printZone.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.side !== undefined ? { side: dto.side } : {}),
          ...(dto.description !== undefined ? { description: dto.description?.trim() ?? null } : {}),
        },
      });
      await this.auditLogs.record(
        {
          actorUserId,
          action: 'PRINT_ZONE_UPDATED',
          entityType: 'PrintZone',
          entityId: id,
          beforeData: existing,
          afterData: updated,
        },
        tx,
      );
      return updated;
    });
  }

  findAllSizes() {
    return this.prisma.printSize.findMany({ orderBy: [{ width: 'asc' }, { height: 'asc' }] });
  }

  async createSize(dto: CreatePrintSizeDto, actorUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.printSize.create({
        data: {
          name: dto.name.trim(),
          slug: slugify(dto.name),
          width: dto.width,
          height: dto.height,
          unit: dto.unit ?? MeasurementUnit.CM,
          description: dto.description?.trim() ?? null,
          isActive: dto.isActive ?? true,
        },
      });
      await this.auditLogs.record(
        {
          actorUserId,
          action: 'PRINT_SIZE_CREATED',
          entityType: 'PrintSize',
          entityId: created.id,
          afterData: created,
        },
        tx,
      );
      return created;
    });
  }

  async updateSize(id: string, dto: UpdatePrintSizeDto, actorUserId: string) {
    const existing = await this.prisma.printSize.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Print size not found');

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.printSize.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.width !== undefined ? { width: dto.width } : {}),
          ...(dto.height !== undefined ? { height: dto.height } : {}),
          ...(dto.unit !== undefined ? { unit: dto.unit } : {}),
          ...(dto.description !== undefined ? { description: dto.description?.trim() ?? null } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
      await this.auditLogs.record(
        {
          actorUserId,
          action: 'PRINT_SIZE_UPDATED',
          entityType: 'PrintSize',
          entityId: id,
          beforeData: existing,
          afterData: updated,
        },
        tx,
      );
      return updated;
    });
  }
}
