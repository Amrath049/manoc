import { BadRequestException, ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { OrderStatus, PaymentMethod, PaymentProvider, PaymentStatus, ProductStatus } from '../common/enums/domain.enums';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CustomizationValidationService } from '../customization/customization-validation.service';
import { PrismaService } from '../database/prisma.service';
import { DeliveryLocationsService } from '../delivery-locations/delivery-locations.service';
import { PaymentsService } from '../payments/payments.service';
import { PricingEngineService } from '../pricing/pricing-engine.service';
import { SettingsService } from '../settings/settings.service';
import { CheckoutService } from './checkout.service';

describe('CheckoutService', () => {
  let service: CheckoutService;
  let prisma: {
    idempotencyRecord: { findUnique: jest.Mock; upsert: jest.Mock };
    address: { findFirst: jest.Mock };
    cart: { findUnique: jest.Mock };
    cartItem: { count: jest.Mock; deleteMany: jest.Mock };
    $executeRaw: jest.Mock;
    order: { create: jest.Mock };
    inventoryMovement: { createMany: jest.Mock };
    $transaction: jest.Mock;
  };
  let paymentsService: { validateMethodEligibility: jest.Mock; initializeOrderPayment: jest.Mock };
  let pricingEngine: { calculateItemPrice: jest.Mock };
  let deliveryLocationsService: { resolveByCoordinates: jest.Mock };

  const sampleAddress = {
    fullName: 'Aarav Mehta',
    phone: '9876543210',
    email: 'aarav@example.com',
    addressLine1: '24, Studio Apartments, 12th Main',
    city: 'Brahmavara',
    state: 'Karnataka',
    postalCode: '576213',
    country: 'India',
    latitude: 13.4314,
    longitude: 74.7459,
  };

  beforeEach(async () => {
    prisma = {
      idempotencyRecord: { findUnique: jest.fn().mockResolvedValue(null), upsert: jest.fn() },
      address: { findFirst: jest.fn() },
      cart: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'cart-1',
          items: [
            {
              id: 'ci-1',
              productId: 'prod-1',
              variantId: 'var-1',
              quantity: 2,
              isCustomized: false,
              product: { id: 'prod-1', name: 'Classic Tee', slug: 'classic-tee', skuPrefix: 'MAN-TS', status: ProductStatus.ACTIVE, deletedAt: null },
              variant: { id: 'var-1', sku: 'MAN-TS-BLK-M', isActive: true, stockQuantity: 10, reservedQuantity: 0, attributeValues: [] },
              placements: [],
            },
          ],
        }),
      },
      cartItem: { count: jest.fn().mockResolvedValue(1), deleteMany: jest.fn() },
      $executeRaw: jest.fn().mockResolvedValue(1),
      order: {
        create: jest.fn().mockResolvedValue({
          id: 'ord-1',
          orderNumber: 'MN-261206-ABCDEF',
          status: OrderStatus.PENDING,
          paymentStatus: PaymentStatus.PENDING,
          fulfillmentStatus: 'UNFULFILLED',
          paymentMethod: PaymentMethod.COD,
          currency: 'INR',
          subtotal: 1198,
          discount: 0,
          tax: 0,
          shippingCharge: 80,
          total: 1278,
          deliveryAddressSnapshot: sampleAddress,
          createdAt: new Date(),
          items: [
            {
              id: 'oi-1',
              productId: 'prod-1',
              variantId: 'var-1',
              productNameSnapshot: 'Classic Tee',
              variantSkuSnapshot: 'MAN-TS-BLK-M',
              selectedAttributesSnapshot: [],
              unitPrice: 599,
              quantity: 2,
              totalPrice: 1198,
              designPlacementsSnapshot: null,
              priceBreakdownSnapshot: [],
            },
          ],
          statusHistory: [],
        }),
      },
      inventoryMovement: { createMany: jest.fn() },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };

    paymentsService = {
      validateMethodEligibility: jest.fn().mockResolvedValue(undefined),
      initializeOrderPayment: jest.fn().mockResolvedValue({
        provider: PaymentProvider.MANUAL_COD,
        method: PaymentMethod.COD,
        status: PaymentStatus.PENDING,
        amount: 1278,
        currency: 'INR',
        providerReference: 'COD-MN-261206-ABCDEF',
      }),
    };

    pricingEngine = {
      calculateItemPrice: jest.fn().mockResolvedValue({
        currency: 'INR',
        productId: 'prod-1',
        variantId: 'var-1',
        quantity: 2,
        baseUnitPrice: 599,
        baseSubtotal: 1198,
        adjustmentsTotal: 0,
        discountTotal: 0,
        unitPrice: 599,
        lineTotal: 1198,
        breakdownLines: [{ label: 'Base', type: 'BASE', amount: 1198, isDiscount: false }],
      }),
    };

    deliveryLocationsService = {
      resolveByCoordinates: jest.fn().mockResolvedValue({
        deliveryLocationId: 'loc-brahmavara',
        deliveryLocationName: 'Brahmavara',
        latitude: 13.4314,
        longitude: 74.7459,
        defaultDeliveryCharge: 40,
        breakdown: [
          { label: 'Delivery Charge', amount: 40, type: 'DEFAULT', description: null },
          { label: 'Handling Charge', amount: 10, type: 'CUSTOM', description: null },
          { label: 'Remote Area Charge', amount: 20, type: 'CUSTOM', description: null },
        ],
        totalDeliveryCharge: 70,
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CheckoutService,
        { provide: PrismaService, useValue: prisma },
        { provide: CustomizationValidationService, useValue: { validateProductCustomization: jest.fn() } },
        { provide: PricingEngineService, useValue: pricingEngine },
        { provide: PaymentsService, useValue: paymentsService },
        { provide: DeliveryLocationsService, useValue: deliveryLocationsService },
        {
          provide: SettingsService,
          useValue: {
            getPublicSettings: jest.fn().mockResolvedValue({
              currency: 'INR',
              shipping: { defaultShippingCharge: 80, freeShippingThreshold: 2000, dispatchTime: '3-5d' },
              cod: { enabled: true, maxOrderValue: 10000 },
            }),
          },
        },
        { provide: AuditLogsService, useValue: { record: jest.fn() } },
      ],
    }).compile();

    service = module.get(CheckoutService);
  });

  it('requires Idempotency-Key header on placeOrder', async () => {
    await expect(
      service.placeOrder('user-1', { address: sampleAddress }, undefined),
    ).rejects.toThrow(BadRequestException);
  });

  it('replays stored order without opening transaction on duplicate Idempotency-Key', async () => {
    const first = await service.placeOrder('user-1', { address: sampleAddress }, 'idem-key-1234');
    expect(first.replayed).toBe(false);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);

    const savedHash = prisma.idempotencyRecord.upsert.mock.calls[0][0].create.requestHash;
    const savedBody = prisma.idempotencyRecord.upsert.mock.calls[0][0].create.responseBody;

    prisma.idempotencyRecord.findUnique.mockResolvedValue({
      key: 'idem-key-1234',
      userId: 'user-1',
      endpoint: 'POST /checkout',
      requestHash: savedHash,
      responseBody: savedBody,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const replay = await service.placeOrder('user-1', { address: sampleAddress }, 'idem-key-1234');
    expect(replay.replayed).toBe(true);
    expect((replay as { orderNumber?: string }).orderNumber).toBe('MN-261206-ABCDEF');
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('throws ConflictException when Idempotency-Key is reused with different payload', async () => {
    prisma.idempotencyRecord.findUnique.mockResolvedValue({
      key: 'idem-key-1234',
      userId: 'user-1',
      endpoint: 'POST /checkout',
      requestHash: 'different-hash',
      responseBody: {},
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(
      service.placeOrder('user-1', { address: sampleAddress }, 'idem-key-1234'),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects checkout if atomic stock reservation returns 0 rows', async () => {
    prisma.$executeRaw.mockResolvedValue(0);

    await expect(
      service.placeOrder('user-1', { address: sampleAddress }, 'idem-key-5678'),
    ).rejects.toThrow('Stock changed while placing order');
    expect(prisma.order.create).not.toHaveBeenCalled();
  });

  it('calculates authoritative delivery charges from coordinates and blocks unserviceable locations', async () => {
    const validated = await service.validateCheckout('user-1', { address: sampleAddress });
    expect(validated.shippingCharge).toBe(70);
    expect(validated.total).toBe(1268);
    expect(validated.deliveryArea?.name).toBe('Brahmavara');

    deliveryLocationsService.resolveByCoordinates.mockResolvedValueOnce(null);
    await expect(
      service.validateCheckout('user-1', { address: sampleAddress }),
    ).rejects.toThrow("Sorry, we currently don't deliver to this location.");
  });
});
