import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AdjustmentType, ConditionOperator, PricingScope } from '../common/enums/domain.enums';
import { CustomizationValidationService } from '../customization/customization-validation.service';
import { PrismaService } from '../database/prisma.service';
import {
  CalculatePricingDto,
  CreateBulkTierDto,
  CreatePricingRuleDto,
  UpdateBulkTierDto,
  UpdatePricingRuleDto,
} from './dto/pricing.dto';
import { PricingEngineService } from './pricing-engine.service';

@Injectable()
export class PricingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricingEngine: PricingEngineService,
    private readonly customizationValidation: CustomizationValidationService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async calculate(dto: CalculatePricingDto) {
    const placements = dto.placements ?? [];
    if (dto.validateCompatibility !== false && placements.length > 0) {
      await this.customizationValidation.validateProductCustomization({
        productId: dto.productId,
        variantId: dto.variantId,
        mode: dto.mode ?? 'PREDEFINED_DESIGN',
        placements,
      });
    }

    return this.pricingEngine.calculateItemPrice({
      productId: dto.productId,
      variantId: dto.variantId,
      quantity: dto.quantity,
      placements,
      allowDraftForPreview: dto.validateCompatibility === false,
    });
  }

  findAllRules() {
    return this.prisma.pricingRule.findMany({
      include: {
        product: { select: { id: true, name: true } },
        conditions: true,
      },
      orderBy: [{ priority: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async createRule(dto: CreatePricingRuleDto, actorUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.pricingRule.create({
        data: {
          name: dto.name.trim(),
          description: dto.description?.trim() ?? null,
          productId: dto.productId ?? null,
          scope: dto.scope ?? (dto.productId ? PricingScope.PRODUCT : PricingScope.GLOBAL),
          priority: dto.priority ?? 100,
          adjustmentType: dto.adjustmentType,
          adjustmentValue: dto.adjustmentValue,
          isDiscount: dto.isDiscount ?? false,
          isActive: dto.isActive ?? true,
          startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
          endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
          ...(dto.conditions?.length
            ? {
                conditions: {
                  create: dto.conditions.map((c) => ({
                    conditionType: c.conditionType,
                    operator: c.operator ?? ConditionOperator.EQ,
                    value: c.value as Prisma.InputJsonValue,
                  })),
                },
              }
            : {}),
        },
        include: { conditions: true },
      });

      await this.auditLogs.record(
        {
          actorUserId,
          action: 'PRICING_RULE_CREATED',
          entityType: 'PricingRule',
          entityId: created.id,
          afterData: created,
        },
        tx,
      );

      return created;
    });
  }

  async updateRule(id: string, dto: UpdatePricingRuleDto, actorUserId: string) {
    const existing = await this.prisma.pricingRule.findUnique({
      where: { id },
      include: { conditions: true },
    });
    if (!existing) throw new NotFoundException('Pricing rule not found');

    return this.prisma.$transaction(async (tx) => {
      if (dto.conditions !== undefined) {
        await tx.pricingRuleCondition.deleteMany({ where: { pricingRuleId: id } });
      }

      const updated = await tx.pricingRule.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined ? { description: dto.description?.trim() ?? null } : {}),
          ...(dto.productId !== undefined ? { productId: dto.productId } : {}),
          ...(dto.scope !== undefined ? { scope: dto.scope } : {}),
          ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
          ...(dto.adjustmentType !== undefined ? { adjustmentType: dto.adjustmentType } : {}),
          ...(dto.adjustmentValue !== undefined ? { adjustmentValue: dto.adjustmentValue } : {}),
          ...(dto.isDiscount !== undefined ? { isDiscount: dto.isDiscount } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
          ...(dto.conditions?.length
            ? {
                conditions: {
                  create: dto.conditions.map((c) => ({
                    conditionType: c.conditionType,
                    operator: c.operator ?? ConditionOperator.EQ,
                    value: c.value as Prisma.InputJsonValue,
                  })),
                },
              }
            : {}),
        },
        include: { conditions: true },
      });

      await this.auditLogs.record(
        {
          actorUserId,
          action: 'PRICING_RULE_UPDATED',
          entityType: 'PricingRule',
          entityId: id,
          beforeData: existing,
          afterData: updated,
        },
        tx,
      );

      return updated;
    });
  }

  async deleteRule(id: string, actorUserId: string) {
    const existing = await this.prisma.pricingRule.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Pricing rule not found');

    return this.prisma.$transaction(async (tx) => {
      await tx.pricingRule.delete({ where: { id } });
      await this.auditLogs.record(
        {
          actorUserId,
          action: 'PRICING_RULE_DELETED',
          entityType: 'PricingRule',
          entityId: id,
          beforeData: existing,
        },
        tx,
      );
      return { deleted: true };
    });
  }

  findAllBulkTiers() {
    return this.prisma.bulkPricingTier.findMany({
      include: { product: { select: { id: true, name: true } } },
      orderBy: [{ minQuantity: 'asc' }],
    });
  }

  async createBulkTier(dto: CreateBulkTierDto, actorUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.bulkPricingTier.create({
        data: {
          productId: dto.productId ?? null,
          minQuantity: dto.minQuantity,
          maxQuantity: dto.maxQuantity ?? null,
          discountType: dto.discountType ?? AdjustmentType.PERCENTAGE,
          discountValue: dto.discountValue,
          isActive: dto.isActive ?? true,
        },
      });
      await this.auditLogs.record(
        {
          actorUserId,
          action: 'BULK_TIER_CREATED',
          entityType: 'BulkPricingTier',
          entityId: created.id,
          afterData: created,
        },
        tx,
      );
      return created;
    });
  }

  async updateBulkTier(id: string, dto: UpdateBulkTierDto, actorUserId: string) {
    const existing = await this.prisma.bulkPricingTier.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Bulk pricing tier not found');

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.bulkPricingTier.update({
        where: { id },
        data: {
          ...(dto.minQuantity !== undefined ? { minQuantity: dto.minQuantity } : {}),
          ...(dto.maxQuantity !== undefined ? { maxQuantity: dto.maxQuantity } : {}),
          ...(dto.discountType !== undefined ? { discountType: dto.discountType } : {}),
          ...(dto.discountValue !== undefined ? { discountValue: dto.discountValue } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
      await this.auditLogs.record(
        {
          actorUserId,
          action: 'BULK_TIER_UPDATED',
          entityType: 'BulkPricingTier',
          entityId: id,
          beforeData: existing,
          afterData: updated,
        },
        tx,
      );
      return updated;
    });
  }

  async deleteBulkTier(id: string, actorUserId: string) {
    const existing = await this.prisma.bulkPricingTier.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Bulk pricing tier not found');

    return this.prisma.$transaction(async (tx) => {
      await tx.bulkPricingTier.delete({ where: { id } });
      await this.auditLogs.record(
        {
          actorUserId,
          action: 'BULK_TIER_DELETED',
          entityType: 'BulkPricingTier',
          entityId: id,
          beforeData: existing,
        },
        tx,
      );
      return { deleted: true };
    });
  }
}
