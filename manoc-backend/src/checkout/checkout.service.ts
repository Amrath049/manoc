import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  FulfillmentStatus,
  InventoryMovementType,
  OrderSource,
  OrderStatus,
  PaymentMethod,
  ProductStatus,
  ProductionPriority,
  ProductionStatus,
} from '../common/enums/domain.enums';
import { CustomizationValidationService } from '../customization/customization-validation.service';
import {
  DeliveryLocationsService,
  type AuthoritativeDeliveryResolution,
} from '../delivery-locations/delivery-locations.service';
import { PrismaService } from '../database/prisma.service';
import { PaymentsService } from '../payments/payments.service';
import { PricingEngineService } from '../pricing/pricing-engine.service';
import { SettingsService } from '../settings/settings.service';
import { CheckoutAddressDto, PlaceOrderDto, ValidateCheckoutDto } from './dto/checkout.dto';

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

function generateOrderNumber(): string {
  const d = new Date();
  const y = String(d.getFullYear()).slice(-2);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const rand = randomBytes(3).toString('hex').toUpperCase();
  return `MN-${y}${m}${day}-${rand}`;
}

export interface DeliveryAddressSnapshot {
  fullName: string;
  phone: string;
  email: string;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  latitude: number | null;
  longitude: number | null;
  placeId: string | null;
  formattedAddress: string | null;
}

@Injectable()
export class CheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly customizationValidation: CustomizationValidationService,
    private readonly pricingEngine: PricingEngineService,
    private readonly paymentsService: PaymentsService,
    private readonly settingsService: SettingsService,
    private readonly auditLogs: AuditLogsService,
    private readonly deliveryLocationsService: DeliveryLocationsService,
  ) {}

  private async resolveAddress(
    userId: string,
    dto: {
      addressId?: string;
      address?: CheckoutAddressDto;
      latitude?: number;
      longitude?: number;
      placeId?: string;
    },
  ): Promise<DeliveryAddressSnapshot> {
    if (dto.addressId) {
      const saved = await this.prisma.address.findFirst({
        where: { id: dto.addressId, userId },
      });
      if (!saved) {
        throw new NotFoundException('Selected delivery address was not found');
      }
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { email: true },
      });
      return {
        fullName: saved.fullName,
        phone: saved.phone,
        email: saved.email || dto.address?.email || user?.email || '',
        addressLine1: saved.addressLine1,
        addressLine2: saved.addressLine2,
        landmark: saved.landmark,
        city: saved.city,
        state: saved.state,
        postalCode: saved.postalCode,
        country: saved.country,
        latitude: dto.latitude ?? dto.address?.latitude ?? saved.latitude ?? null,
        longitude: dto.longitude ?? dto.address?.longitude ?? saved.longitude ?? null,
        placeId: dto.placeId ?? dto.address?.placeId ?? saved.placeId ?? null,
        formattedAddress: dto.address?.formattedAddress ?? saved.formattedAddress ?? null,
      };
    }

    if (!dto.address) {
      throw new BadRequestException('Provide either addressId or a complete delivery address');
    }

    return {
      fullName: dto.address.fullName.trim(),
      phone: dto.address.phone.trim(),
      email: dto.address.email.trim().toLowerCase(),
      addressLine1: dto.address.addressLine1.trim(),
      addressLine2: dto.address.addressLine2?.trim() ?? null,
      landmark: dto.address.landmark?.trim() ?? null,
      city: dto.address.city.trim(),
      state: dto.address.state.trim(),
      postalCode: dto.address.postalCode.trim(),
      country: dto.address.country?.trim() || 'India',
      latitude: dto.latitude ?? dto.address.latitude ?? null,
      longitude: dto.longitude ?? dto.address.longitude ?? null,
      placeId: dto.placeId ?? dto.address.placeId?.trim() ?? null,
      formattedAddress: dto.address.formattedAddress?.trim() ?? null,
    };
  }

  private async resolveAuthoritativeDelivery(
    addressSnapshot: DeliveryAddressSnapshot,
  ): Promise<AuthoritativeDeliveryResolution> {
    if (
      typeof addressSnapshot.latitude !== 'number' ||
      typeof addressSnapshot.longitude !== 'number' ||
      !Number.isFinite(addressSnapshot.latitude) ||
      !Number.isFinite(addressSnapshot.longitude)
    ) {
      throw new BadRequestException(
        'Please search and pin your delivery location on the map to verify serviceability and delivery charges.',
      );
    }

    const resolved = await this.deliveryLocationsService.resolveByCoordinates(
      addressSnapshot.latitude,
      addressSnapshot.longitude,
    );
    if (!resolved) {
      throw new BadRequestException("Sorry, we currently don't deliver to this location.");
    }
    return resolved;
  }

  private async prepareCartSnapshot(userId: string, shippingChargeOverride?: number) {
    const cart = await this.prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          orderBy: { createdAt: 'asc' },
          include: {
            product: {
              select: {
                id: true,
                name: true,
                slug: true,
                skuPrefix: true,
                status: true,
                deletedAt: true,
              },
            },
            variant: {
              include: {
                attributeValues: {
                  include: {
                    attributeValue: {
                      include: { attribute: { select: { name: true, slug: true } } },
                    },
                  },
                },
              },
            },
            placements: {
              orderBy: { layerOrder: 'asc' },
              include: {
                design: { select: { id: true, name: true, slug: true } },
                printZone: { select: { id: true, name: true, slug: true, side: true } },
                printSize: {
                  select: { id: true, name: true, slug: true, width: true, height: true, unit: true },
                },
                printProfile: { select: { id: true, name: true, printingMethod: true } },
              },
            },
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      throw new BadRequestException('Your cart is empty');
    }

    const publicSettings = await this.settingsService.getPublicSettings();
    let subtotal = 0;
    let totalDiscount = 0;

    const preparedItems = [];
    for (const item of cart.items) {
      if (item.product.status !== ProductStatus.ACTIVE || item.product.deletedAt !== null) {
        throw new BadRequestException(`Product "${item.product.name}" is no longer available`);
      }
      if (!item.variant.isActive) {
        throw new BadRequestException(`Variant ${item.variant.sku} is no longer active`);
      }
      const available = item.variant.stockQuantity - item.variant.reservedQuantity;
      if (available < item.quantity) {
        throw new BadRequestException(
          `Insufficient stock for "${item.product.name}" (${item.variant.sku}): requested ${item.quantity}, available ${Math.max(0, available)}`,
        );
      }

      if (item.isCustomized && item.placements.length > 0) {
        await this.customizationValidation.validateProductCustomization({
          productId: item.productId,
          variantId: item.variantId,
          mode: 'PREDEFINED_DESIGN',
          placements: item.placements.map((p) => ({
            designId: p.designId,
            printZoneId: p.printZoneId,
            printSizeId: p.printSizeId,
            printProfileId: p.printProfileId ?? undefined,
            posX: Number(p.posX),
            posY: Number(p.posY),
            width: Number(p.width),
            height: Number(p.height),
            rotation: Number(p.rotation),
            scale: Number(p.scale),
          })),
        });
      }

      const pricing = await this.pricingEngine.calculateItemPrice({
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
        placements: item.placements.map((p) => ({
          designId: p.designId,
          printZoneId: p.printZoneId,
          printSizeId: p.printSizeId,
          printProfileId: p.printProfileId ?? undefined,
        })),
      });

      subtotal = roundMoney(subtotal + pricing.lineTotal);
      totalDiscount = roundMoney(totalDiscount + pricing.discountTotal);

      preparedItems.push({
        cartItem: item,
        pricing,
      });
    }

    const freeThreshold = publicSettings.shipping.freeShippingThreshold;
    const defaultCharge = publicSettings.shipping.defaultShippingCharge;
    const shippingCharge =
      shippingChargeOverride !== undefined
        ? roundMoney(shippingChargeOverride)
        : subtotal >= freeThreshold
          ? 0
          : defaultCharge;
    const tax = 0;
    const total = roundMoney(subtotal + tax + shippingCharge);

    return {
      cartId: cart.id,
      currency: publicSettings.currency,
      subtotal,
      discount: totalDiscount,
      tax,
      shippingCharge,
      total,
      preparedItems,
      codMaxOrderValue: publicSettings.cod.maxOrderValue,
      codEnabled: publicSettings.cod.enabled,
    };
  }

  async validateCheckout(userId: string, dto: ValidateCheckoutDto) {
    const paymentMethod = dto.paymentMethod ?? PaymentMethod.COD;
    const addressSnapshot = await this.resolveAddress(userId, dto);
    const deliveryResolution = await this.resolveAuthoritativeDelivery(addressSnapshot);
    const summary = await this.prepareCartSnapshot(userId, deliveryResolution.totalDeliveryCharge);

    await this.paymentsService.validateMethodEligibility(
      paymentMethod,
      summary.total,
      summary.currency,
    );

    const enrichedAddress: DeliveryAddressSnapshot & {
      deliveryLocationId: string;
      deliveryLocationName: string;
    } = {
      ...addressSnapshot,
      deliveryLocationId: deliveryResolution.deliveryLocationId,
      deliveryLocationName: deliveryResolution.deliveryLocationName,
    };

    return {
      valid: true,
      currency: summary.currency,
      paymentMethod,
      subtotal: summary.subtotal,
      discount: summary.discount,
      tax: summary.tax,
      shippingCharge: summary.shippingCharge,
      total: summary.total,
      codEligible: summary.codEnabled && summary.total <= summary.codMaxOrderValue,
      codMaxOrderValue: summary.codMaxOrderValue,
      addressSnapshot: enrichedAddress,
      deliveryArea: {
        id: deliveryResolution.deliveryLocationId,
        name: deliveryResolution.deliveryLocationName,
        defaultDeliveryCharge: deliveryResolution.defaultDeliveryCharge,
        breakdown: deliveryResolution.breakdown,
        totalDeliveryCharge: deliveryResolution.totalDeliveryCharge,
      },
      items: summary.preparedItems.map(({ cartItem, pricing }) => ({
        cartItemId: cartItem.id,
        productId: cartItem.productId,
        variantId: cartItem.variantId,
        productName: cartItem.product.name,
        sku: cartItem.variant.sku,
        quantity: cartItem.quantity,
        unitPrice: pricing.unitPrice,
        lineTotal: pricing.lineTotal,
        breakdownLines: pricing.breakdownLines,
      })),
    };
  }

  async placeOrder(userId: string, dto: PlaceOrderDto, idempotencyKey: string | undefined) {
    if (!idempotencyKey || idempotencyKey.trim().length < 8) {
      throw new BadRequestException('Idempotency-Key header (minimum 8 chars) is required');
    }

    const cleanKey = idempotencyKey.trim();
    const endpoint = 'POST /checkout';
    const paymentMethod = dto.paymentMethod ?? PaymentMethod.COD;

    const addressSnapshot = await this.resolveAddress(userId, dto);
    const deliveryResolution = await this.resolveAuthoritativeDelivery(addressSnapshot);
    const deliveryChargesSnapshot = {
      deliveryLocationId: deliveryResolution.deliveryLocationId,
      deliveryLocationName: deliveryResolution.deliveryLocationName,
      defaultDeliveryCharge: deliveryResolution.defaultDeliveryCharge,
      breakdown: deliveryResolution.breakdown,
      totalDeliveryCharge: deliveryResolution.totalDeliveryCharge,
    };
    const enrichedAddressSnapshot = {
      ...addressSnapshot,
      deliveryLocationId: deliveryResolution.deliveryLocationId,
      deliveryLocationName: deliveryResolution.deliveryLocationName,
    };

    const requestHash = createHash('sha256')
      .update(
        JSON.stringify({
          userId,
          paymentMethod,
          addressSnapshot: enrichedAddressSnapshot,
          deliveryChargesSnapshot,
          customerNotes: dto.customerNotes?.trim() ?? '',
        }),
      )
      .digest('hex');

    const existingIdem = await this.prisma.idempotencyRecord.findUnique({
      where: {
        key_userId_endpoint: { key: cleanKey, userId, endpoint },
      },
    });

    if (existingIdem && existingIdem.expiresAt > new Date()) {
      if (existingIdem.requestHash !== requestHash) {
        throw new ConflictException(
          'Idempotency-Key was already used with a different checkout payload',
        );
      }
      return {
        ...(existingIdem.responseBody as Record<string, unknown>),
        replayed: true,
      };
    }

    const summary = await this.prepareCartSnapshot(userId, deliveryResolution.totalDeliveryCharge);
    const orderNumber = generateOrderNumber();

    const paymentInit = await this.paymentsService.initializeOrderPayment(paymentMethod, {
      orderNumber,
      amount: summary.total,
      currency: summary.currency,
      customerId: userId,
    });

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        // Re-check cart hasn't changed inside transaction before reserving
        const activeCartCount = await tx.cartItem.count({ where: { cartId: summary.cartId } });
        if (activeCartCount === 0) {
          throw new BadRequestException('Your cart is empty');
        }

        // Atomically reserve stock with row-level conditional checks to avoid overselling
        for (const { cartItem } of summary.preparedItems) {
          const updatedCount = await tx.$executeRaw`
            UPDATE "ProductVariant"
            SET "reservedQuantity" = "reservedQuantity" + ${cartItem.quantity}, "updatedAt" = NOW()
            WHERE "id" = ${cartItem.variantId}
              AND "isActive" = true
              AND ("stockQuantity" - "reservedQuantity") >= ${cartItem.quantity}
          `;
          if (updatedCount === 0) {
            throw new BadRequestException(
              `Stock changed while placing order for "${cartItem.product.name}" (${cartItem.variant.sku}). Please review your cart.`,
            );
          }
        }

        const order = await tx.order.create({
          data: {
            orderNumber,
            customerId: userId,
            source: OrderSource.DIRECT_CHECKOUT,
            status: OrderStatus.PENDING,
            paymentStatus: paymentInit.status,
            fulfillmentStatus: FulfillmentStatus.UNFULFILLED,
            subtotal: summary.subtotal,
            discount: summary.discount,
            tax: summary.tax,
            shippingCharge: summary.shippingCharge,
            total: summary.total,
            currency: summary.currency,
            paymentMethod: paymentInit.method,
            deliveryAddressSnapshot: enrichedAddressSnapshot as unknown as Prisma.InputJsonValue,
            deliveryLocationId: deliveryResolution.deliveryLocationId,
            deliveryLocationNameSnapshot: deliveryResolution.deliveryLocationName,
            deliveryLatitude: deliveryResolution.latitude,
            deliveryLongitude: deliveryResolution.longitude,
            deliveryChargesSnapshot: deliveryChargesSnapshot as unknown as Prisma.InputJsonValue,
            customerNotes: dto.customerNotes?.trim() ?? null,
            idempotencyKey: cleanKey,
            items: {
              create: summary.preparedItems.map(({ cartItem, pricing }) => ({
                productId: cartItem.productId,
                variantId: cartItem.variantId,
                productNameSnapshot: cartItem.product.name,
                productSkuSnapshot: cartItem.product.skuPrefix || cartItem.product.slug,
                variantSkuSnapshot: cartItem.variant.sku,
                selectedAttributesSnapshot: cartItem.variant.attributeValues.map((av) => ({
                  attribute: av.attributeValue.attribute.name,
                  slug: av.attributeValue.attribute.slug,
                  value: av.attributeValue.value,
                })) as unknown as Prisma.InputJsonValue,
                unitPrice: pricing.unitPrice,
                quantity: cartItem.quantity,
                totalPrice: pricing.lineTotal,
                designSelectionsSnapshot: cartItem.isCustomized
                  ? (cartItem.placements.map((p) => ({
                      designId: p.designId,
                      name: p.design.name,
                      slug: p.design.slug,
                    })) as unknown as Prisma.InputJsonValue)
                  : Prisma.JsonNull,
                printZonesSnapshot: cartItem.isCustomized
                  ? (cartItem.placements.map((p) => ({
                      printZoneId: p.printZoneId,
                      name: p.printZone.name,
                      side: p.printZone.side,
                    })) as unknown as Prisma.InputJsonValue)
                  : Prisma.JsonNull,
                designPlacementsSnapshot: cartItem.isCustomized
                  ? (cartItem.placements.map((p) => ({
                      designId: p.designId,
                      designName: p.design.name,
                      printZoneId: p.printZoneId,
                      printZoneName: p.printZone.name,
                      printSizeId: p.printSizeId,
                      printSizeName: p.printSize.name,
                      posX: Number(p.posX),
                      posY: Number(p.posY),
                      width: Number(p.width),
                      height: Number(p.height),
                      rotation: Number(p.rotation),
                      scale: Number(p.scale),
                    })) as unknown as Prisma.InputJsonValue)
                  : Prisma.JsonNull,
                printingConfigSnapshot: cartItem.isCustomized
                  ? (cartItem.placements
                      .map((p) => p.printProfile)
                      .filter(Boolean) as unknown as Prisma.InputJsonValue)
                  : Prisma.JsonNull,
                priceBreakdownSnapshot:
                  pricing.breakdownLines as unknown as Prisma.InputJsonValue,
              })),
            },
            statusHistory: {
              create: {
                previousStatus: null,
                newStatus: OrderStatus.PENDING,
                changedByUserId: userId,
                note: `Order placed (${paymentInit.method})`,
              },
            },
            payments: {
              create: {
                provider: paymentInit.provider,
                method: paymentInit.method,
                status: paymentInit.status,
                amount: paymentInit.amount,
                currency: paymentInit.currency,
                providerReference: paymentInit.providerReference,
              },
            },
            productionJob: {
              create: {
                status: ProductionStatus.QUEUED,
                priority: ProductionPriority.NORMAL,
                notes: summary.preparedItems.some((i) => i.cartItem.isCustomized)
                  ? 'Contains predefined MANOC design print placement(s)'
                  : 'Standard retail fulfillment',
              },
            },
          },
          include: {
            items: true,
            payments: true,
            statusHistory: true,
            productionJob: true,
          },
        });

        await tx.inventoryMovement.createMany({
          data: summary.preparedItems.map(({ cartItem }) => ({
            productVariantId: cartItem.variantId,
            movementType: InventoryMovementType.ORDER_RESERVATION,
            quantityDelta: 0,
            reservedDelta: cartItem.quantity,
            referenceType: 'ORDER',
            referenceId: order.id,
            note: `Stock reserved for order ${order.orderNumber}`,
            createdByUserId: userId,
          })),
        });

        await tx.cartItem.deleteMany({ where: { cartId: summary.cartId } });

        await this.auditLogs.record(
          {
            actorUserId: userId,
            action: 'ORDER_PLACED',
            entityType: 'Order',
            entityId: order.id,
            afterData: {
              orderNumber: order.orderNumber,
              total: Number(order.total),
              itemCount: order.items.length,
              paymentMethod: order.paymentMethod,
            },
          },
          tx,
        );

        const responsePayload = {
          id: order.id,
          orderNumber: order.orderNumber,
          status: order.status,
          paymentStatus: order.paymentStatus,
          fulfillmentStatus: order.fulfillmentStatus,
          paymentMethod: order.paymentMethod,
          currency: order.currency,
          subtotal: Number(order.subtotal),
          discount: Number(order.discount),
          tax: Number(order.tax),
          shippingCharge: Number(order.shippingCharge),
          total: Number(order.total),
          deliveryAddressSnapshot: order.deliveryAddressSnapshot,
          deliveryLocationId: order.deliveryLocationId,
          deliveryLocationNameSnapshot: order.deliveryLocationNameSnapshot,
          deliveryLatitude: order.deliveryLatitude,
          deliveryLongitude: order.deliveryLongitude,
          deliveryChargesSnapshot: order.deliveryChargesSnapshot,
          createdAt: order.createdAt,
          items: order.items.map((oi) => ({
            id: oi.id,
            productId: oi.productId,
            variantId: oi.variantId,
            productNameSnapshot: oi.productNameSnapshot,
            variantSkuSnapshot: oi.variantSkuSnapshot,
            selectedAttributesSnapshot: oi.selectedAttributesSnapshot,
            unitPrice: Number(oi.unitPrice),
            quantity: oi.quantity,
            totalPrice: Number(oi.totalPrice),
            designPlacementsSnapshot: oi.designPlacementsSnapshot,
            priceBreakdownSnapshot: oi.priceBreakdownSnapshot,
          })),
          statusHistory: order.statusHistory,
        };

        await tx.idempotencyRecord.upsert({
          where: {
            key_userId_endpoint: { key: cleanKey, userId, endpoint },
          },
          update: {
            requestHash,
            responseStatus: 201,
            responseBody: responsePayload as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
          create: {
            key: cleanKey,
            userId,
            endpoint,
            requestHash,
            responseStatus: 201,
            responseBody: responsePayload as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        });

        return responsePayload;
      });

      return { ...result, replayed: false };
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        const raced = await this.prisma.idempotencyRecord.findUnique({
          where: { key_userId_endpoint: { key: cleanKey, userId, endpoint } },
        });
        if (raced && raced.requestHash === requestHash) {
          return {
            ...(raced.responseBody as Record<string, unknown>),
            replayed: true,
          };
        }
      }
      throw err;
    }
  }
}
