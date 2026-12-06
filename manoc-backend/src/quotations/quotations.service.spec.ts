import {
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  EnquiryStatus,
  OrderSource,
  OrderStatus,
  PaymentMethod,
  PaymentProvider,
  PaymentStatus,
  QuotationStatus,
} from '../common/enums/domain.enums';
import { IdempotencyService } from '../common/services/idempotency.service';
import { PrismaService } from '../database/prisma.service';
import { PaymentsService } from '../payments/payments.service';
import { UsersService } from '../users/users.service';
import { QuotationsService } from './quotations.service';

describe('QuotationsService', () => {
  let service: QuotationsService;
  let prisma: {
    quotation: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
      create: jest.Mock;
      aggregate: jest.Mock;
    };
    quotationItem: { deleteMany: jest.Mock; createMany: jest.Mock };
    enquiry: { findUnique: jest.Mock; update: jest.Mock };
    conversation: { findUnique: jest.Mock; update: jest.Mock };
    message: { create: jest.Mock };
    order: { findUnique: jest.Mock; create: jest.Mock };
    product: { findMany: jest.Mock };
    productVariant: { findMany: jest.Mock };
    inventoryMovement: { createMany: jest.Mock };
    $executeRaw: jest.Mock;
    $transaction: jest.Mock;
  };
  let idempotency: {
    requireKey: jest.Mock;
    computeRequestHash: jest.Mock;
    checkReplay: jest.Mock;
    saveInTransaction: jest.Mock;
    handleRaceCondition: jest.Mock;
  };
  let usersService: { resolveDeliveryAddressSnapshot: jest.Mock };
  let paymentsService: { initializeOrderPayment: jest.Mock };
  let auditLogs: { record: jest.Mock };

  beforeEach(async () => {
    prisma = {
      quotation: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        create: jest.fn(),
        aggregate: jest.fn(),
      },
      quotationItem: { deleteMany: jest.fn(), createMany: jest.fn() },
      enquiry: { findUnique: jest.fn(), update: jest.fn() },
      conversation: { findUnique: jest.fn().mockResolvedValue(null), update: jest.fn() },
      message: { create: jest.fn() },
      order: { findUnique: jest.fn(), create: jest.fn() },
      product: { findMany: jest.fn().mockResolvedValue([]) },
      productVariant: { findMany: jest.fn().mockResolvedValue([]) },
      inventoryMovement: { createMany: jest.fn() },
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };
    idempotency = {
      requireKey: jest.fn((k) => k || 'idem-key-12345'),
      computeRequestHash: jest.fn(() => 'hash-123'),
      checkReplay: jest.fn().mockResolvedValue(null),
      saveInTransaction: jest.fn(),
      handleRaceCondition: jest.fn().mockResolvedValue(null),
    };
    usersService = {
      resolveDeliveryAddressSnapshot: jest.fn().mockResolvedValue({
        fullName: 'Aarav',
        phone: '+919999999999',
        email: 'aarav@example.com',
        addressLine1: '12 MG Road',
        addressLine2: null,
        landmark: null,
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
        country: 'India',
      }),
    };
    paymentsService = {
      initializeOrderPayment: jest.fn().mockResolvedValue({
        provider: PaymentProvider.MANUAL_COD,
        method: PaymentMethod.COD,
        status: PaymentStatus.PENDING,
        amount: 2500,
        currency: 'INR',
        providerReference: 'COD-REF-1',
      }),
    };
    auditLogs = { record: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QuotationsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditLogsService, useValue: auditLogs },
        { provide: PaymentsService, useValue: paymentsService },
        { provide: UsersService, useValue: usersService },
        { provide: IdempotencyService, useValue: idempotency },
      ],
    }).compile();

    service = module.get(QuotationsService);
  });

  it('blocks direct PATCH edits on non-DRAFT quotations', async () => {
    prisma.quotation.findUnique.mockResolvedValue({
      id: 'qt-1',
      status: QuotationStatus.SENT,
      items: [],
    });

    await expect(
      service.updateDraftQuotation('admin-1', 'qt-1', { discount: 100 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('sends DRAFT quotation, supersedes prior SENT version, and updates enquiry status', async () => {
    prisma.quotation.findUnique.mockResolvedValue({
      id: 'qt-2',
      quotationNumber: 'QT-ENQ-1',
      enquiryId: 'enq-1',
      version: 2,
      status: QuotationStatus.DRAFT,
      validUntil: new Date(Date.now() + 86_400_000),
      enquiry: { id: 'enq-1', status: EnquiryStatus.UNDER_REVIEW },
      items: [{ id: 'qi-1' }],
    });
    prisma.quotation.update.mockResolvedValue({
      id: 'qt-2',
      quotationNumber: 'QT-ENQ-1',
      version: 2,
      status: QuotationStatus.SENT,
      total: 2500,
      currency: 'INR',
      items: [{ id: 'qi-1' }],
    });

    const sent = await service.sendQuotation('admin-1', 'qt-2');

    expect(sent.status).toBe(QuotationStatus.SENT);
    expect(prisma.quotation.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          enquiryId: 'enq-1',
          status: QuotationStatus.SENT,
        }),
        data: { status: QuotationStatus.SUPERSEDED },
      }),
    );
    expect(prisma.enquiry.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'enq-1' },
        data: { status: EnquiryStatus.QUOTATION_SENT },
      }),
    );
  });

  it('revises SENT quotation into version + 1 DRAFT and marks prior version SUPERSEDED', async () => {
    prisma.quotation.findUnique.mockResolvedValue({
      id: 'qt-1',
      quotationNumber: 'QT-ENQ-1',
      enquiryId: 'enq-1',
      version: 1,
      status: QuotationStatus.SENT,
      discount: 0,
      tax: 0,
      shippingCharge: 0,
      currency: 'INR',
      validUntil: null,
      customerNotes: 'Old note',
      adminNotes: null,
      enquiry: { id: 'enq-1', status: EnquiryStatus.QUOTATION_SENT },
      order: null,
      items: [
        {
          id: 'qi-1',
          productId: null,
          variantId: null,
          label: 'Custom Batch Tee',
          quantity: 10,
          unitPrice: 450,
          productSnapshot: { name: 'Custom Batch Tee' },
          customizationSnapshot: null,
          priceBreakdown: { unitPrice: 450 },
        },
      ],
    });
    prisma.quotation.aggregate.mockResolvedValue({ _max: { version: 1 } });
    prisma.quotation.create.mockResolvedValue({
      id: 'qt-2',
      quotationNumber: 'QT-ENQ-1',
      version: 2,
      status: QuotationStatus.DRAFT,
      total: 4000,
      items: [],
    });

    const revised = await service.reviseQuotation('admin-1', 'qt-1', { discount: 500 });

    expect(revised.version).toBe(2);
    expect(revised.status).toBe(QuotationStatus.DRAFT);
    expect(prisma.quotation.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: QuotationStatus.SUPERSEDED },
      }),
    );
  });

  it('marks expired quotation EXPIRED and throws when customer tries to accept', async () => {
    prisma.quotation.findFirst.mockResolvedValue({
      id: 'qt-1',
      enquiryId: 'enq-1',
      status: QuotationStatus.SENT,
      validUntil: new Date(Date.now() - 10_000),
      enquiry: { id: 'enq-1', customerId: 'user-1' },
      items: [],
    });

    await expect(service.acceptQuotation('user-1', 'qt-1')).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.quotation.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: QuotationStatus.EXPIRED } }),
    );
  });

  it('converts an ACCEPTED quotation into an order with stock reservation and marks enquiry CONVERTED', async () => {
    prisma.quotation.findFirst.mockResolvedValue({
      id: 'qt-1',
      quotationNumber: 'QT-ENQ-1',
      enquiryId: 'enq-1',
      version: 1,
      status: QuotationStatus.ACCEPTED,
      subtotal: 2500,
      discount: 0,
      tax: 0,
      shippingCharge: 0,
      total: 2500,
      currency: 'INR',
      validUntil: new Date(Date.now() + 86_400_000),
      customerNotes: null,
      enquiry: { id: 'enq-1', customerId: 'user-1', status: EnquiryStatus.ACCEPTED },
      order: null,
      items: [
        {
          id: 'qi-1',
          productId: 'prod-1',
          variantId: 'var-1',
          label: 'Heavyweight Tee (L / Charcoal)',
          productSnapshot: { name: 'Heavyweight Tee', skuPrefix: 'HWT', variantSku: 'HWT-L' },
          customizationSnapshot: { placements: [] },
          quantity: 5,
          unitPrice: 500,
          totalPrice: 2500,
          priceBreakdown: { unitPrice: 500, quantity: 5, totalPrice: 2500 },
        },
      ],
    });
    prisma.order.findUnique.mockResolvedValue(null);
    prisma.order.create.mockResolvedValue({
      id: 'ord-1',
      orderNumber: 'MNC-261206-123456',
      source: OrderSource.QUOTATION,
      quotationId: 'qt-1',
      enquiryId: 'enq-1',
      status: OrderStatus.PENDING,
      paymentStatus: PaymentStatus.PENDING,
      fulfillmentStatus: 'UNFULFILLED',
      paymentMethod: PaymentMethod.COD,
      currency: 'INR',
      subtotal: 2500,
      discount: 0,
      tax: 0,
      shippingCharge: 0,
      total: 2500,
      deliveryAddressSnapshot: {},
      customerNotes: null,
      createdAt: new Date(),
      items: [
        {
          id: 'oi-1',
          productNameSnapshot: 'Heavyweight Tee',
          variantSkuSnapshot: 'HWT-L',
          quantity: 5,
          unitPrice: 500,
          totalPrice: 2500,
        },
      ],
      payments: [
        {
          id: 'pay-1',
          provider: PaymentProvider.MANUAL_COD,
          method: PaymentMethod.COD,
          status: PaymentStatus.PENDING,
          amount: 2500,
          currency: 'INR',
          providerReference: 'COD-REF-1',
        },
      ],
    });

    const converted = await service.convertAcceptedQuotationToOrder(
      'user-1',
      'qt-1',
      { addressId: 'addr-1', paymentMethod: PaymentMethod.COD },
      'idem-key-12345',
    );

    expect(converted.replayed).toBe(false);
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(prisma.inventoryMovement.createMany).toHaveBeenCalledTimes(1);
    expect(prisma.enquiry.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'enq-1' },
        data: { status: EnquiryStatus.CONVERTED },
      }),
    );
    expect(idempotency.saveInTransaction).toHaveBeenCalledTimes(1);
  });

  it('rejects duplicate conversion attempts when quotation already has an order', async () => {
    prisma.quotation.findFirst.mockResolvedValue({
      id: 'qt-1',
      enquiryId: 'enq-1',
      status: QuotationStatus.ACCEPTED,
      enquiry: { id: 'enq-1', customerId: 'user-1', status: EnquiryStatus.CONVERTED },
      order: { id: 'ord-1', orderNumber: 'MNC-1' },
      items: [],
    });

    await expect(
      service.convertAcceptedQuotationToOrder('user-1', 'qt-1', { addressId: 'addr-1' }, 'idem-key-2'),
    ).rejects.toThrow(ConflictException);
  });
});
