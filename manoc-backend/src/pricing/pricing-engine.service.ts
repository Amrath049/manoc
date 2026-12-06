import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  AdjustmentType,
  PricingConditionType,
  PricingScope,
  ProductStatus,
} from '../common/enums/domain.enums';
import { PrismaService } from '../database/prisma.service';

export interface PricingPlacementContext {
  printZoneId: string;
  printSizeId: string;
  printProfileId?: string;
  designId?: string;
}

export interface PriceBreakdownLine {
  label: string;
  type: 'BASE' | 'RULE' | 'BULK_DISCOUNT';
  ruleId?: string;
  amount: number;
  isDiscount: boolean;
}

export interface PricingCalculationResult {
  currency: string;
  productId: string;
  variantId: string | null;
  quantity: number;
  baseUnitPrice: number;
  baseSubtotal: number;
  adjustmentsTotal: number;
  discountTotal: number;
  unitPrice: number;
  lineTotal: number;
  breakdownLines: PriceBreakdownLine[];
}

function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

@Injectable()
export class PricingEngineService {
  constructor(private readonly prisma: PrismaService) {}

  async calculateItemPrice(params: {
    productId: string;
    variantId?: string;
    quantity: number;
    placements?: PricingPlacementContext[];
    allowDraftForPreview?: boolean;
  }): Promise<PricingCalculationResult> {
    if (params.quantity < 1) {
      throw new BadRequestException('Quantity must be at least 1');
    }

    const product = await this.prisma.product.findFirst({
      where: {
        id: params.productId,
        deletedAt: null,
        ...(params.allowDraftForPreview ? {} : { status: ProductStatus.ACTIVE }),
      },
      include: {
        printZones: { include: { printProfile: true } },
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    let variant: {
      id: string;
      price: unknown;
      attributeValues: Array<{
        attributeValueId: string;
        attributeValue: { value: string; attribute: { slug: string } };
      }>;
    } | null = null;

    if (params.variantId) {
      variant = await this.prisma.productVariant.findFirst({
        where: {
          id: params.variantId,
          productId: product.id,
          ...(params.allowDraftForPreview ? {} : { isActive: true }),
        },
        include: {
          attributeValues: {
            include: {
              attributeValue: {
                include: { attribute: { select: { slug: true } } },
              },
            },
          },
        },
      });

      if (!variant) {
        throw new BadRequestException('Selected variant is unavailable');
      }
    }

    const baseUnitPrice = roundMoney(
      variant ? Number(variant.price) : Number(product.basePrice),
    );
    const baseSubtotal = roundMoney(baseUnitPrice * params.quantity);
    const placements = params.placements ?? [];

    const printSizes = placements.length
      ? await this.prisma.printSize.findMany({
          where: { id: { in: placements.map((p) => p.printSizeId) } },
          select: { id: true, slug: true, name: true },
        })
      : [];

    const printProfileIds = Array.from(
      new Set(
        placements
          .map((p) => p.printProfileId)
          .filter((id): id is string => Boolean(id)),
      ),
    );
    const printProfiles = printProfileIds.length
      ? await this.prisma.printProfile.findMany({
          where: { id: { in: printProfileIds } },
          select: { id: true, printingMethod: true },
        })
      : [];

    const now = new Date();
    const rules = await this.prisma.pricingRule.findMany({
      where: {
        isActive: true,
        OR: [
          { scope: PricingScope.GLOBAL },
          { scope: PricingScope.PRODUCT, productId: product.id },
          { scope: PricingScope.CATEGORY },
        ],
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
        ],
      },
      include: { conditions: true },
      orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
    });

    const breakdownLines: PriceBreakdownLine[] = [
      {
        label: `Base (${params.quantity} × ₹${baseUnitPrice})`,
        type: 'BASE',
        amount: baseSubtotal,
        isDiscount: false,
      },
    ];

    let runningSubtotal = baseSubtotal;
    let adjustmentsTotal = 0;
    let discountTotal = 0;

    for (const rule of rules) {
      if (rule.scope === PricingScope.PRODUCT && rule.productId !== product.id) {
        continue;
      }

      const matchMultiplier = this.evaluateRuleConditions(rule.conditions, {
        variant,
        quantity: params.quantity,
        placements,
        printSizes,
        printProfiles,
        productPrintZones: product.printZones,
      });

      if (matchMultiplier <= 0) continue;

      const value = Number(rule.adjustmentValue);
      let delta = 0;
      if (rule.adjustmentType === AdjustmentType.FIXED_PER_UNIT) {
        delta = roundMoney(value * params.quantity * matchMultiplier);
      } else if (rule.adjustmentType === AdjustmentType.FIXED_FLAT) {
        delta = roundMoney(value * matchMultiplier);
      } else if (rule.adjustmentType === AdjustmentType.PERCENTAGE) {
        delta = roundMoney((runningSubtotal * value) / 100);
      }

      if (delta === 0) continue;

      if (rule.isDiscount) {
        discountTotal = roundMoney(discountTotal + delta);
        runningSubtotal = Math.max(0, roundMoney(runningSubtotal - delta));
      } else {
        adjustmentsTotal = roundMoney(adjustmentsTotal + delta);
        runningSubtotal = roundMoney(runningSubtotal + delta);
      }

      breakdownLines.push({
        label: matchMultiplier > 1 ? `${rule.name} (×${matchMultiplier})` : rule.name,
        type: 'RULE',
        ruleId: rule.id,
        amount: delta,
        isDiscount: rule.isDiscount,
      });
    }

    // Bulk Pricing Tiers (prefer product-specific tier over global tier)
    const tiers = await this.prisma.bulkPricingTier.findMany({
      where: {
        isActive: true,
        minQuantity: { lte: params.quantity },
        OR: [{ productId: product.id }, { productId: null }],
        AND: [{ OR: [{ maxQuantity: null }, { maxQuantity: { gte: params.quantity } }] }],
      },
      orderBy: [{ productId: 'desc' }, { minQuantity: 'desc' }],
    });

    const productTier = tiers.find((t) => t.productId === product.id);
    const selectedTier = productTier ?? tiers[0];

    if (selectedTier) {
      const tierVal = Number(selectedTier.discountValue);
      const tierDiscount =
        selectedTier.discountType === AdjustmentType.PERCENTAGE
          ? roundMoney((runningSubtotal * tierVal) / 100)
          : roundMoney(tierVal * params.quantity);

      if (tierDiscount > 0) {
        discountTotal = roundMoney(discountTotal + tierDiscount);
        runningSubtotal = Math.max(0, roundMoney(runningSubtotal - tierDiscount));
        breakdownLines.push({
          label:
            selectedTier.discountType === AdjustmentType.PERCENTAGE
              ? `Bulk discount (${selectedTier.minQuantity}+ units · ${tierVal}%)`
              : `Bulk discount (${selectedTier.minQuantity}+ units)`,
          type: 'BULK_DISCOUNT',
          amount: tierDiscount,
          isDiscount: true,
        });
      }
    }

    const lineTotal = roundMoney(runningSubtotal);
    const unitPrice = roundMoney(lineTotal / params.quantity);

    return {
      currency: product.currency,
      productId: product.id,
      variantId: variant?.id ?? null,
      quantity: params.quantity,
      baseUnitPrice,
      baseSubtotal,
      adjustmentsTotal,
      discountTotal,
      unitPrice,
      lineTotal,
      breakdownLines,
    };
  }

  private evaluateRuleConditions(
    conditions: Array<{ conditionType: string; operator: string; value: unknown }>,
    ctx: {
      variant: {
        id: string;
        attributeValues: Array<{
          attributeValueId: string;
          attributeValue: { value: string; attribute: { slug: string } };
        }>;
      } | null;
      quantity: number;
      placements: PricingPlacementContext[];
      printSizes: Array<{ id: string; slug: string }>;
      printProfiles: Array<{ id: string; printingMethod: string }>;
      productPrintZones: Array<{
        printZoneId: string;
        printProfile: { printingMethod: string } | null;
      }>;
    },
  ): number {
    if (conditions.length === 0) return 1;

    let multiplier = 1;

    for (const cond of conditions) {
      const val = (cond.value ?? {}) as Record<string, unknown>;

      switch (cond.conditionType) {
        case PricingConditionType.VARIANT: {
          if (!ctx.variant || val.variantId !== ctx.variant.id) return 0;
          break;
        }
        case PricingConditionType.ATTRIBUTE_VALUE: {
          if (!ctx.variant) return 0;
          const matched = ctx.variant.attributeValues.some((av) => {
            if (val.attributeValueId && av.attributeValueId === val.attributeValueId) return true;
            if (
              val.attributeSlug &&
              val.value &&
              av.attributeValue.attribute.slug === val.attributeSlug &&
              av.attributeValue.value.toLowerCase() === String(val.value).toLowerCase()
            ) {
              return true;
            }
            return false;
          });
          if (!matched) return 0;
          break;
        }
        case PricingConditionType.PRINT_SIZE: {
          const matchingPlacements = ctx.placements.filter((p) => {
            if (val.printSizeId && p.printSizeId === val.printSizeId) return true;
            const sizeMeta = ctx.printSizes.find((s) => s.id === p.printSizeId);
            return Boolean(val.slug && sizeMeta?.slug === val.slug);
          });
          if (matchingPlacements.length === 0) return 0;
          multiplier = Math.max(multiplier, matchingPlacements.length);
          break;
        }
        case PricingConditionType.PRINTING_METHOD: {
          const methodMatched = ctx.placements.some((p) => {
            const explicit = ctx.printProfiles.find((pp) => pp.id === p.printProfileId);
            if (explicit?.printingMethod === val.printingMethod) return true;
            const zoneProfile = ctx.productPrintZones.find(
              (pz) => pz.printZoneId === p.printZoneId,
            )?.printProfile;
            return zoneProfile?.printingMethod === val.printingMethod;
          });
          if (!methodMatched) return 0;
          break;
        }
        case PricingConditionType.DESIGN_COUNT_MIN: {
          const minCount = Number(val.count ?? 1);
          if (ctx.placements.length < minCount) return 0;
          break;
        }
        case PricingConditionType.DESIGN_COUNT_MAX: {
          const maxCount = Number(val.count ?? 10);
          if (ctx.placements.length > maxCount) return 0;
          break;
        }
        case PricingConditionType.QUANTITY_MIN: {
          const minQty = Number(val.quantity ?? 1);
          if (ctx.quantity < minQty) return 0;
          break;
        }
        case PricingConditionType.QUANTITY_MAX: {
          const maxQty = Number(val.quantity ?? 999999);
          if (ctx.quantity > maxQty) return 0;
          break;
        }
        default:
          return 0;
      }
    }

    return multiplier;
  }
}
