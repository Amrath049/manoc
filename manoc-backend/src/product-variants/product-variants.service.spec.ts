import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { PrismaService } from '../database/prisma.service';
import { ProductVariantsService } from './product-variants.service';

describe('ProductVariantsService', () => {
  let service: ProductVariantsService;
  let prisma: {
    product: { findFirst: jest.Mock };
    productVariant: { findUnique: jest.Mock; create: jest.Mock; update: jest.Mock };
    inventoryMovement: { create: jest.Mock };
    $transaction: jest.Mock;
  };
  let auditLogs: { record: jest.Mock };

  beforeEach(async () => {
    prisma = {
      product: { findFirst: jest.fn() },
      productVariant: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
      inventoryMovement: { create: jest.fn() },
      $transaction: jest.fn((cb: (tx: unknown) => Promise<unknown>) => cb(prisma)),
    };
    auditLogs = { record: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductVariantsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditLogsService, useValue: auditLogs },
      ],
    }).compile();

    service = module.get<ProductVariantsService>(ProductVariantsService);
  });

  it('rejects reducing stock below reservedQuantity', async () => {
    prisma.productVariant.findUnique.mockResolvedValue({
      id: 'var-1',
      stockQuantity: 10,
      reservedQuantity: 6,
    });

    await expect(
      service.updateVariant('var-1', { stockQuantity: 4 }, 'admin-1'),
    ).rejects.toThrow(BadRequestException);
  });

  it('generates only missing combinations and skips existing ones', async () => {
    prisma.product.findFirst.mockResolvedValue({
      id: 'prod-1',
      skuPrefix: 'MAN-TS',
      basePrice: 399,
      currency: 'INR',
      attributes: [
        { values: [{ id: 'c1', value: 'Black' }, { id: 'c2', value: 'White' }] },
        { values: [{ id: 's1', value: 'M' }, { id: 's2', value: 'L' }] },
      ],
      variants: [
        {
          sku: 'MAN-TS-BLAC-M',
          attributeValues: [{ attributeValueId: 'c1' }, { attributeValueId: 's1' }],
        },
      ],
    });
    prisma.productVariant.create.mockImplementation(({ data }) =>
      Promise.resolve({ id: `v-${data.sku}`, ...data }),
    );

    const result = await service.generateVariants(
      'prod-1',
      { defaultPrice: 429, defaultStock: 15 },
      'admin-1',
    );

    expect(result.createdCount).toBe(3);
    expect(prisma.productVariant.create).toHaveBeenCalledTimes(3);
    expect(prisma.inventoryMovement.create).toHaveBeenCalledTimes(3);
    expect(auditLogs.record).toHaveBeenCalledTimes(1);
  });
});
