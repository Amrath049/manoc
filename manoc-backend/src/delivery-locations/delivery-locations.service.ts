import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { slugify } from '../common/utils/slug.util';
import { PrismaService } from '../database/prisma.service';
import { DeliveryGeometryService, type NormalizedPolygonResult } from './delivery-geometry.service';
import {
  CreateDeliveryLocationDto,
  DeliveryLocationChargeDto,
  UpdateDeliveryLocationDto,
  ValidateBoundaryDto,
} from './dto/delivery-location.dto';

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

export interface DeliveryChargeBreakdownLine {
  label: string;
  amount: number;
  type: 'DEFAULT' | 'CUSTOM';
  description: string | null;
}

export interface AuthoritativeDeliveryResolution {
  deliveryLocationId: string;
  deliveryLocationName: string;
  latitude: number;
  longitude: number;
  defaultDeliveryCharge: number;
  breakdown: DeliveryChargeBreakdownLine[];
  totalDeliveryCharge: number;
}

type DeliveryLocationWithCharges = Prisma.DeliveryLocationGetPayload<{
  include: { charges: true };
}>;

@Injectable()
export class DeliveryLocationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly geometry: DeliveryGeometryService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  computeChargeBreakdown(location: {
    defaultDeliveryCharge: Prisma.Decimal | number;
    charges: Array<{
      id: string;
      name: string;
      amount: Prisma.Decimal | number;
      description: string | null;
      isEnabled: boolean;
      sortOrder: number;
    }>;
  }) {
    const defaultCharge = roundMoney(Number(location.defaultDeliveryCharge ?? 0));
    const sortedCharges = [...location.charges].sort((a, b) => a.sortOrder - b.sortOrder);
    const enabledCustom = sortedCharges.filter((c) => c.isEnabled);

    const breakdown: DeliveryChargeBreakdownLine[] = [
      {
        label: 'Delivery Charge',
        amount: defaultCharge,
        type: 'DEFAULT',
        description: null,
      },
      ...enabledCustom.map((c) => ({
        label: c.name,
        amount: roundMoney(Number(c.amount)),
        type: 'CUSTOM' as const,
        description: c.description ?? null,
      })),
    ];

    const totalDeliveryCharge = roundMoney(
      breakdown.reduce((sum, item) => sum + item.amount, 0),
    );

    return {
      defaultDeliveryCharge: defaultCharge,
      charges: sortedCharges.map((c) => ({
        id: c.id,
        name: c.name,
        amount: roundMoney(Number(c.amount)),
        description: c.description ?? null,
        isEnabled: c.isEnabled,
        sortOrder: c.sortOrder,
      })),
      breakdown,
      totalDeliveryCharge,
    };
  }

  private serializeLocation(location: DeliveryLocationWithCharges) {
    const pricing = this.computeChargeBreakdown(location);
    return {
      id: location.id,
      name: location.name,
      slug: location.slug,
      description: location.description,
      boundaryGeoJson: location.boundaryGeoJson,
      bbox: {
        minLat: location.minLat,
        maxLat: location.maxLat,
        minLng: location.minLng,
        maxLng: location.maxLng,
      },
      center: {
        lat: location.centerLat,
        lng: location.centerLng,
      },
      isActive: location.isActive,
      createdAt: location.createdAt,
      updatedAt: location.updatedAt,
      ...pricing,
    };
  }

  private async ensureUniqueNameAndSlug(name: string, excludeId?: string): Promise<string> {
    const trimmedName = name.trim();
    const slug = slugify(trimmedName);
    if (!slug) {
      throw new BadRequestException('Delivery location name must contain valid alphanumeric characters');
    }

    const duplicate = await this.prisma.deliveryLocation.findFirst({
      where: {
        ...(excludeId ? { id: { not: excludeId } } : {}),
        OR: [
          { name: { equals: trimmedName, mode: 'insensitive' } },
          { slug },
        ],
      },
      select: { id: true, name: true },
    });

    if (duplicate) {
      throw new ConflictException(`Delivery location "${duplicate.name}" already exists`);
    }

    return slug;
  }

  private async findOverlapConflict(normalized: NormalizedPolygonResult, excludeId?: string) {
    const activeOthers = await this.prisma.deliveryLocation.findMany({
      where: {
        isActive: true,
        ...(excludeId ? { id: { not: excludeId } } : {}),
        maxLat: { gte: normalized.bbox.minLat },
        minLat: { lte: normalized.bbox.maxLat },
        maxLng: { gte: normalized.bbox.minLng },
        minLng: { lte: normalized.bbox.maxLng },
      },
      select: {
        id: true,
        name: true,
        boundaryGeoJson: true,
        minLat: true,
        maxLat: true,
        minLng: true,
        maxLng: true,
      },
    });

    return this.geometry.findConflictingBoundary(normalized, activeOthers);
  }

  private normalizeChargeInputs(charges?: DeliveryLocationChargeDto[]) {
    return (charges ?? []).map((c, idx) => ({
      name: c.name.trim(),
      amount: roundMoney(Number(c.amount)),
      description: c.description?.trim() || null,
      isEnabled: c.isEnabled !== false,
      sortOrder: c.sortOrder ?? idx,
    }));
  }

  async validateBoundary(dto: ValidateBoundaryDto) {
    const normalized = this.geometry.normalizeAndValidatePolygon(dto.boundaryGeoJson);
    const conflict = await this.findOverlapConflict(normalized, dto.excludeId);
    if (conflict) {
      return {
        valid: false,
        conflictId: conflict.id,
        conflictName: conflict.name,
        message: `Boundary overlaps with existing active delivery area "${conflict.name}".`,
      };
    }
    return {
      valid: true,
      conflictId: null,
      conflictName: null,
      message: 'Delivery boundary is valid and does not overlap any active delivery area.',
      bbox: normalized.bbox,
      center: normalized.center,
      areaSqKm: Math.round((normalized.areaSqMeters / 1_000_000) * 1000) / 1000,
    };
  }

  async findAdminAll() {
    const locations = await this.prisma.deliveryLocation.findMany({
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      include: {
        charges: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
        _count: { select: { orders: true, addresses: true } },
      },
    });

    return locations.map((loc) => ({
      ...this.serializeLocation(loc),
      ordersCount: loc._count.orders,
      addressesCount: loc._count.addresses,
    }));
  }

  async findAdminOne(id: string) {
    const location = await this.prisma.deliveryLocation.findUnique({
      where: { id },
      include: {
        charges: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
        _count: { select: { orders: true, addresses: true } },
      },
    });
    if (!location) {
      throw new NotFoundException('Delivery location not found');
    }
    return {
      ...this.serializeLocation(location),
      ordersCount: location._count.orders,
      addressesCount: location._count.addresses,
    };
  }

  async create(dto: CreateDeliveryLocationDto, adminUserId: string) {
    const slug = await this.ensureUniqueNameAndSlug(dto.name);
    const normalized = this.geometry.normalizeAndValidatePolygon(dto.boundaryGeoJson);
    const willBeActive = dto.isActive !== false;

    if (willBeActive) {
      const conflict = await this.findOverlapConflict(normalized);
      if (conflict) {
        throw new ConflictException(
          `Delivery boundary overlaps with existing active delivery area "${conflict.name}".`,
        );
      }
    }

    const chargeRows = this.normalizeChargeInputs(dto.charges);

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.deliveryLocation.create({
        data: {
          name: dto.name.trim(),
          slug,
          description: dto.description?.trim() || null,
          boundaryGeoJson: normalized.geoJson as unknown as Prisma.InputJsonValue,
          minLat: normalized.bbox.minLat,
          maxLat: normalized.bbox.maxLat,
          minLng: normalized.bbox.minLng,
          maxLng: normalized.bbox.maxLng,
          centerLat: normalized.center.lat,
          centerLng: normalized.center.lng,
          defaultDeliveryCharge: roundMoney(Number(dto.defaultDeliveryCharge)),
          isActive: willBeActive,
          createdByAdminId: adminUserId,
          updatedByAdminId: adminUserId,
          ...(chargeRows.length > 0 ? { charges: { create: chargeRows } } : {}),
        },
        include: { charges: { orderBy: { sortOrder: 'asc' } } },
      });

      await this.auditLogs.record(
        {
          actorUserId: adminUserId,
          action: 'DELIVERY_LOCATION_CREATED',
          entityType: 'DeliveryLocation',
          entityId: created.id,
          afterData: {
            name: created.name,
            defaultDeliveryCharge: Number(created.defaultDeliveryCharge),
            isActive: created.isActive,
            chargesCount: created.charges.length,
          },
        },
        tx,
      );

      return this.serializeLocation(created);
    });
  }

  async update(id: string, dto: UpdateDeliveryLocationDto, adminUserId: string) {
    const existing = await this.prisma.deliveryLocation.findUnique({
      where: { id },
      include: { charges: { orderBy: { sortOrder: 'asc' } } },
    });
    if (!existing) {
      throw new NotFoundException('Delivery location not found');
    }

    const nextSlug =
      dto.name !== undefined
        ? await this.ensureUniqueNameAndSlug(dto.name, id)
        : existing.slug;

    const normalized =
      dto.boundaryGeoJson !== undefined
        ? this.geometry.normalizeAndValidatePolygon(dto.boundaryGeoJson)
        : this.geometry.normalizeAndValidatePolygon(existing.boundaryGeoJson);

    const nextIsActive = dto.isActive !== undefined ? dto.isActive : existing.isActive;
    if (nextIsActive) {
      const conflict = await this.findOverlapConflict(normalized, id);
      if (conflict) {
        throw new ConflictException(
          `Delivery boundary overlaps with existing active delivery area "${conflict.name}".`,
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.charges !== undefined) {
        await tx.deliveryLocationCharge.deleteMany({ where: { deliveryLocationId: id } });
      }
      const nextCharges = dto.charges !== undefined ? this.normalizeChargeInputs(dto.charges) : null;

      const updated = await tx.deliveryLocation.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim(), slug: nextSlug } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description?.trim() || null }
            : {}),
          ...(dto.boundaryGeoJson !== undefined
            ? {
                boundaryGeoJson: normalized.geoJson as unknown as Prisma.InputJsonValue,
                minLat: normalized.bbox.minLat,
                maxLat: normalized.bbox.maxLat,
                minLng: normalized.bbox.minLng,
                maxLng: normalized.bbox.maxLng,
                centerLat: normalized.center.lat,
                centerLng: normalized.center.lng,
              }
            : {}),
          ...(dto.defaultDeliveryCharge !== undefined
            ? { defaultDeliveryCharge: roundMoney(Number(dto.defaultDeliveryCharge)) }
            : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
          updatedByAdminId: adminUserId,
          ...(nextCharges !== null && nextCharges.length > 0
            ? { charges: { create: nextCharges } }
            : {}),
        },
        include: { charges: { orderBy: { sortOrder: 'asc' } } },
      });

      await this.auditLogs.record(
        {
          actorUserId: adminUserId,
          action: 'DELIVERY_LOCATION_UPDATED',
          entityType: 'DeliveryLocation',
          entityId: id,
          beforeData: {
            name: existing.name,
            defaultDeliveryCharge: Number(existing.defaultDeliveryCharge),
            isActive: existing.isActive,
          },
          afterData: {
            name: updated.name,
            defaultDeliveryCharge: Number(updated.defaultDeliveryCharge),
            isActive: updated.isActive,
          },
        },
        tx,
      );

      return this.serializeLocation(updated);
    });
  }

  async toggleStatus(id: string, isActive: boolean, adminUserId: string) {
    return this.update(id, { isActive }, adminUserId);
  }

  async remove(id: string, adminUserId: string) {
    const existing = await this.prisma.deliveryLocation.findUnique({
      where: { id },
      include: { _count: { select: { orders: true } } },
    });
    if (!existing) {
      throw new NotFoundException('Delivery location not found');
    }
    if (existing._count.orders > 0) {
      throw new BadRequestException(
        'Cannot delete a delivery location linked to past orders. Deactivate it instead.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.deliveryLocation.delete({ where: { id } });
      await this.auditLogs.record(
        {
          actorUserId: adminUserId,
          action: 'DELIVERY_LOCATION_DELETED',
          entityType: 'DeliveryLocation',
          entityId: id,
          beforeData: { name: existing.name, slug: existing.slug },
        },
        tx,
      );
    });

    return { deleted: true, id };
  }

  async findPublicActiveSummary() {
    const active = await this.prisma.deliveryLocation.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      include: { charges: { where: { isEnabled: true }, orderBy: { sortOrder: 'asc' } } },
    });
    return active.map((loc) => ({
      id: loc.id,
      name: loc.name,
      slug: loc.slug,
      description: loc.description,
      center: { lat: loc.centerLat, lng: loc.centerLng },
      boundaryGeoJson: loc.boundaryGeoJson,
      ...this.computeChargeBreakdown(loc),
    }));
  }

  async resolveByCoordinates(
    latitude: number,
    longitude: number,
  ): Promise<AuthoritativeDeliveryResolution | null> {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return null;
    }

    const candidates = await this.prisma.deliveryLocation.findMany({
      where: {
        isActive: true,
        minLat: { lte: latitude },
        maxLat: { gte: latitude },
        minLng: { lte: longitude },
        maxLng: { gte: longitude },
      },
      orderBy: [{ createdAt: 'asc' }, { name: 'asc' }],
      include: {
        charges: { where: { isEnabled: true }, orderBy: { sortOrder: 'asc' } },
      },
    });

    for (const candidate of candidates) {
      if (this.geometry.isPointInBoundary(latitude, longitude, candidate.boundaryGeoJson)) {
        const pricing = this.computeChargeBreakdown(candidate);
        return {
          deliveryLocationId: candidate.id,
          deliveryLocationName: candidate.name,
          latitude,
          longitude,
          defaultDeliveryCharge: pricing.defaultDeliveryCharge,
          breakdown: pricing.breakdown,
          totalDeliveryCharge: pricing.totalDeliveryCharge,
        };
      }
    }

    return null;
  }

  async checkAvailability(latitude: number, longitude: number) {
    const resolved = await this.resolveByCoordinates(latitude, longitude);
    if (!resolved) {
      return {
        deliverable: false,
        message: "Sorry, we currently don't deliver to this location.",
        deliveryLocation: null,
      };
    }

    return {
      deliverable: true,
      message: `Delivery available in ${resolved.deliveryLocationName}.`,
      deliveryLocation: {
        id: resolved.deliveryLocationId,
        name: resolved.deliveryLocationName,
        defaultDeliveryCharge: resolved.defaultDeliveryCharge,
        breakdown: resolved.breakdown,
        totalDeliveryCharge: resolved.totalDeliveryCharge,
      },
    };
  }
}
