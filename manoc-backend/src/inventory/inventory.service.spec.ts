import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { InventoryMovementType } from '../common/enums/domain.enums';
import { PrismaService } from '../database/prisma.service';
import { InventoryService } from './inventory.service';

describe('InventoryService', () => {
  let service: InventoryService;
  let prisma: {
    productVariant: { findUnique: jest.Mock; findUniqueOrThrow: jest.Mock };
    inventoryMovement: { create: jest.Mock; count: jest.Mock };
    $executeRaw: jest.Mock;
    $transaction: jest.Mock;
  };
  let auditLogs: { record: jest.Mock };

  beforeEach(async () => {
    prisma = {
      productVariant: {
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      inventoryMovement: {
        create: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };
    auditLogs = { record: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditLogsService, useValue: auditLogs },
      ],
    }).compile();

    service = module.get(InventoryService);
  });

  it('rejects manual adjustment that violates reserved stock floor', async () => {
    prisma.productVariant.findUnique.mockResolvedValue({
      id: 'var-1',
      sku: 'TEE-M',
      stockQuantity: 10,
      reservedQuantity: 8,
    });
    prisma.$executeRaw.mockResolvedValue(0);

    await expect(
      service.createAdjustment('admin-1', {
        productVariantId: 'var-1',
        movementType: InventoryMovementType.STOCK_REDUCTION,
        quantityDelta: -5,
        note: 'Damaged batch',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('applies valid stock addition, logs InventoryMovement, and records AuditLog', async () => {
    prisma.productVariant.findUnique.mockResolvedValue({
      id: 'var-1',
      sku: 'TEE-M',
      stockQuantity: 10,
      reservedQuantity: 2,
    });
    prisma.productVariant.findUniqueOrThrow.mockResolvedValue({
      id: 'var-1',
      sku: 'TEE-M',
      stockQuantity: 25,
      reservedQuantity: 2,
    });
    prisma.inventoryMovement.create.mockResolvedValue({
      id: 'mov-1',
      movementType: InventoryMovementType.STOCK_ADDITION,
      quantityDelta: 15,
    });

    const res = await service.createAdjustment('admin-1', {
      productVariantId: 'var-1',
      movementType: InventoryMovementType.STOCK_ADDITION,
      quantityDelta: 15,
      note: 'Restock arrival',
    });

    expect(res.quantityDelta).toBe(15);
    expect(auditLogs.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'INVENTORY_ADJUSTED', entityId: 'var-1' }),
      prisma,
    );
  });

  it('skips duplicate fulfillment deduction when already deducted for an order', async () => {
    prisma.inventoryMovement.count.mockResolvedValueOnce(1);

    await service.fulfillOrderReservationsInTx(
      prisma as never,
      'ord-1',
      'MNC-1',
      [{ variantId: 'var-1', quantity: 2 }],
      'admin-1',
    );

    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });
});
