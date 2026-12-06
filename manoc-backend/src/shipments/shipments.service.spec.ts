import { Test, TestingModule } from '@nestjs/testing';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  FulfillmentStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ShipmentStatus,
} from '../common/enums/domain.enums';
import { PrismaService } from '../database/prisma.service';
import { InventoryService } from '../inventory/inventory.service';
import { ShipmentsService } from './shipments.service';

describe('ShipmentsService', () => {
  let service: ShipmentsService;
  let prisma: {
    order: { findUnique: jest.Mock; update: jest.Mock };
    shipment: { create: jest.Mock; findUnique: jest.Mock; update: jest.Mock };
    payment: { update: jest.Mock };
    $transaction: jest.Mock;
  };
  let inventoryService: { fulfillOrderReservationsInTx: jest.Mock };
  let auditLogs: { record: jest.Mock };

  beforeEach(async () => {
    prisma = {
      order: { findUnique: jest.fn(), update: jest.fn() },
      shipment: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
      payment: { update: jest.fn() },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };
    inventoryService = { fulfillOrderReservationsInTx: jest.fn() };
    auditLogs = { record: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ShipmentsService,
        { provide: PrismaService, useValue: prisma },
        { provide: InventoryService, useValue: inventoryService },
        { provide: AuditLogsService, useValue: auditLogs },
      ],
    }).compile();

    service = module.get(ShipmentsService);
  });

  it('creates dispatched shipment, deducts reserved stock, and updates Order to SHIPPED', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: 'ord-1',
      orderNumber: 'MNC-100',
      status: OrderStatus.PROCESSING,
      fulfillmentStatus: FulfillmentStatus.READY_TO_SHIP,
      paymentMethod: PaymentMethod.COD,
      paymentStatus: PaymentStatus.PENDING,
      total: 1299,
      items: [{ variantId: 'var-1', quantity: 2 }],
    });
    prisma.shipment.create.mockResolvedValue({
      id: 'ship-1',
      orderId: 'ord-1',
      courier: 'Delhivery',
      trackingNumber: 'DLV-999',
      status: ShipmentStatus.SHIPPED,
    });

    const created = await service.createShipment('admin-1', {
      orderId: 'ord-1',
      courier: 'Delhivery',
      trackingNumber: 'DLV-999',
      status: ShipmentStatus.SHIPPED,
    });

    expect(created.status).toBe(ShipmentStatus.SHIPPED);
    expect(inventoryService.fulfillOrderReservationsInTx).toHaveBeenCalledTimes(1);
    expect(prisma.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: OrderStatus.SHIPPED,
          fulfillmentStatus: FulfillmentStatus.SHIPPED,
        }),
      }),
    );
  });

  it('marks order DELIVERED and COD payment PAID when markCodPaid is true', async () => {
    prisma.shipment.findUnique.mockResolvedValue({
      id: 'ship-1',
      status: ShipmentStatus.OUT_FOR_DELIVERY,
      trackingNumber: 'DLV-999',
      shippedAt: new Date(),
      deliveredAt: null,
      order: {
        id: 'ord-1',
        orderNumber: 'MNC-100',
        status: OrderStatus.SHIPPED,
        fulfillmentStatus: FulfillmentStatus.SHIPPED,
        paymentStatus: PaymentStatus.PENDING,
        items: [{ variantId: 'var-1', quantity: 2 }],
        payments: [{ id: 'pay-1', status: PaymentStatus.PENDING }],
      },
    });
    prisma.shipment.update.mockResolvedValue({
      id: 'ship-1',
      status: ShipmentStatus.DELIVERED,
      trackingNumber: 'DLV-999',
    });

    await service.updateShipment('admin-1', 'ship-1', {
      status: ShipmentStatus.DELIVERED,
      markCodPaid: true,
    });

    expect(prisma.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'pay-1' },
        data: expect.objectContaining({ status: PaymentStatus.PAID }),
      }),
    );
    expect(prisma.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: OrderStatus.DELIVERED,
          fulfillmentStatus: FulfillmentStatus.DELIVERED,
          paymentStatus: PaymentStatus.PAID,
        }),
      }),
    );
  });
});
