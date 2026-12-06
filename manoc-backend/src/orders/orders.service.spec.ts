import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { OrderStatus } from '../common/enums/domain.enums';
import { PrismaService } from '../database/prisma.service';
import { InventoryService } from '../inventory/inventory.service';
import { OrdersService } from './orders.service';

describe('OrdersService', () => {
  let service: OrdersService;
  let prisma: {
    order: { findFirst: jest.Mock; update: jest.Mock; findMany: jest.Mock; count: jest.Mock };
    $executeRaw: jest.Mock;
    inventoryMovement: { create: jest.Mock; count: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      order: {
        findFirst: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
      inventoryMovement: {
        create: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };

    const auditLogsMock = { record: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        InventoryService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditLogsService, useValue: auditLogsMock },
      ],
    }).compile();

    service = module.get(OrdersService);
  });

  it('throws NotFoundException when order is not owned by user', async () => {
    prisma.order.findFirst.mockResolvedValue(null);

    await expect(service.findCustomerOrder('user-1', 'MN-261206-OTHER')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('cancels pending order and releases reserved variant stock', async () => {
    prisma.order.findFirst.mockResolvedValue({
      id: 'ord-1',
      orderNumber: 'MN-261206-111111',
      customerId: 'user-1',
      status: OrderStatus.PENDING,
      items: [{ id: 'oi-1', variantId: 'var-1', quantity: 3 }],
    });

    prisma.order.update.mockResolvedValue({
      id: 'ord-1',
      orderNumber: 'MN-261206-111111',
      source: 'DIRECT_CHECKOUT',
      status: OrderStatus.CANCELLED,
      paymentStatus: 'PENDING',
      fulfillmentStatus: 'CANCELLED',
      paymentMethod: 'COD',
      currency: 'INR',
      subtotal: 1797,
      discount: 0,
      tax: 0,
      shippingCharge: 80,
      total: 1877,
      deliveryAddressSnapshot: {},
      customerNotes: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      items: [],
      statusHistory: [],
      payments: [],
      shipments: [],
      productionJob: null,
    });

    const result = await service.cancelCustomerOrder('user-1', 'ord-1', {
      reason: 'Changed mind',
    });

    expect(result.status).toBe(OrderStatus.CANCELLED);
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(prisma.inventoryMovement.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          productVariantId: 'var-1',
          movementType: 'ORDER_CANCELLATION_RELEASE',
          reservedDelta: -3,
        }),
      }),
    );
  });

  it('rejects customer cancellation for already shipped orders', async () => {
    prisma.order.findFirst.mockResolvedValue({
      id: 'ord-2',
      orderNumber: 'MN-261206-222222',
      customerId: 'user-1',
      status: OrderStatus.SHIPPED,
      items: [],
    });

    await expect(
      service.cancelCustomerOrder('user-1', 'ord-2', {}),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.order.update).not.toHaveBeenCalled();
  });
});
