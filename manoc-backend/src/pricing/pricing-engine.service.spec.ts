import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  AdjustmentType,
  PricingConditionType,
  PricingScope,
  ProductStatus,
} from '../common/enums/domain.enums';
import { PrismaService } from '../database/prisma.service';
import { PricingEngineService } from './pricing-engine.service';

describe('PricingEngineService', () => {
  let service: PricingEngineService;
  let prisma: {
    product: { findFirst: jest.Mock };
    productVariant: { findFirst: jest.Mock };
    printSize: { findMany: jest.Mock };
    printProfile: { findMany: jest.Mock };
    pricingRule: { findMany: jest.Mock };
    bulkPricingTier: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      product: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'prod-1',
          currency: 'INR',
          basePrice: 899,
          status: ProductStatus.ACTIVE,
          printZones: [{ printZoneId: 'zone-front', printProfile: { printingMethod: 'DTF' } }],
        }),
      },
      productVariant: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'var-xxl',
          price: 949,
          attributeValues: [
            {
              attributeValueId: 'av-xxl',
              attributeValue: { value: 'XXL', attribute: { slug: 'size' } },
            },
            {
              attributeValueId: 'av-heavy',
              attributeValue: { value: 'Heavyweight 240 GSM', attribute: { slug: 'material' } },
            },
          ],
        }),
      },
      printSize: {
        findMany: jest.fn().mockResolvedValue([{ id: 'size-lg', slug: 'large', name: 'Large' }]),
      },
      printProfile: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      pricingRule: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      bulkPricingTier: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PricingEngineService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(PricingEngineService);
  });

  it('rejects quantities below 1', async () => {
    await expect(
      service.calculateItemPrice({ productId: 'prod-1', quantity: 0 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws NotFoundException when product is missing', async () => {
    prisma.product.findFirst.mockResolvedValue(null);

    await expect(
      service.calculateItemPrice({ productId: 'missing', quantity: 1 }),
    ).rejects.toThrow(NotFoundException);
  });

  it('computes variant attribute surcharge, print size multiplier, and product-specific bulk tier discount', async () => {
    prisma.pricingRule.findMany.mockResolvedValue([
      {
        id: 'rule-xxl',
        name: 'XXL & Above',
        scope: PricingScope.GLOBAL,
        productId: null,
        adjustmentType: AdjustmentType.FIXED_PER_UNIT,
        adjustmentValue: 50,
        isDiscount: false,
        conditions: [
          {
            conditionType: PricingConditionType.ATTRIBUTE_VALUE,
            operator: 'EQUALS',
            value: { attributeSlug: 'size', value: 'XXL' },
          },
        ],
      },
      {
        id: 'rule-large',
        name: 'Large Print Area',
        scope: PricingScope.GLOBAL,
        productId: null,
        adjustmentType: AdjustmentType.FIXED_PER_UNIT,
        adjustmentValue: 120,
        isDiscount: false,
        conditions: [
          {
            conditionType: PricingConditionType.PRINT_SIZE,
            operator: 'EQUALS',
            value: { slug: 'large' },
          },
        ],
      },
    ]);

    prisma.bulkPricingTier.findMany.mockResolvedValue([
      {
        id: 'tier-global',
        productId: null,
        minQuantity: 25,
        discountType: AdjustmentType.PERCENTAGE,
        discountValue: 8,
      },
      {
        id: 'tier-prod',
        productId: 'prod-1',
        minQuantity: 25,
        discountType: AdjustmentType.PERCENTAGE,
        discountValue: 10,
      },
    ]);

    const res = await service.calculateItemPrice({
      productId: 'prod-1',
      variantId: 'var-xxl',
      quantity: 30,
      placements: [
        { printZoneId: 'zone-front', printSizeId: 'size-lg' },
        { printZoneId: 'zone-front', printSizeId: 'size-lg' },
      ],
    });

    // Base: 949 * 30 = 28,470
    // XXL rule: 50 * 30 = 1,500
    // Large print (x2 placements): 120 * 30 * 2 = 7,200
    // Subtotal before bulk = 28,470 + 1,500 + 7,200 = 37,170
    // Product tier (10%): 3,717
    // Final lineTotal = 33,453
    expect(res.currency).toBe('INR');
    expect(res.baseUnitPrice).toBe(949);
    expect(res.baseSubtotal).toBe(28470);
    expect(res.adjustmentsTotal).toBe(8700);
    expect(res.discountTotal).toBe(3717);
    expect(res.lineTotal).toBe(33453);
    expect(res.unitPrice).toBe(1115.1);
    expect(res.breakdownLines.map((l) => l.type)).toEqual([
      'BASE',
      'RULE',
      'RULE',
      'BULK_DISCOUNT',
    ]);
  });

  it('uses product basePrice when no variantId is supplied', async () => {
    const res = await service.calculateItemPrice({
      productId: 'prod-1',
      quantity: 2,
      placements: [],
    });

    expect(res.variantId).toBeNull();
    expect(res.baseUnitPrice).toBe(899);
    expect(res.lineTotal).toBe(1798);
  });
});
