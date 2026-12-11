import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  FulfillmentStatus,
  OrderStatus,
  PaymentStatus,
} from '../common/enums/domain.enums';
import { PrismaService } from '../database/prisma.service';
import { InventoryService } from '../inventory/inventory.service';
import {
  AddAdminOrderNoteDto,
  AdminOrderQueryDto,
  CancelOrderDto,
  CustomerOrderQueryDto,
  UpdateAdminOrderStatusDto,
  UpdateAdminPaymentStatusDto,
} from './dto/order.dto';

const CANCELLABLE_ORDER_STATUSES = new Set<string>([
  OrderStatus.PENDING,
  OrderStatus.CONFIRMED,
]);

function serializeOrder(order: {
  id: string;
  orderNumber: string;
  source: string;
  status: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  paymentMethod: string;
  currency: string;
  subtotal: Prisma.Decimal;
  discount: Prisma.Decimal;
  tax: Prisma.Decimal;
  shippingCharge: Prisma.Decimal;
  total: Prisma.Decimal;
  deliveryAddressSnapshot: Prisma.JsonValue;
  deliveryLocationId?: string | null;
  deliveryLocationNameSnapshot?: string | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
  deliveryChargesSnapshot?: Prisma.JsonValue | null;
  customerNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
  items: Array<{
    id: string;
    productId: string | null;
    variantId: string | null;
    productNameSnapshot: string;
    productSkuSnapshot: string;
    variantSkuSnapshot: string;
    selectedAttributesSnapshot: Prisma.JsonValue;
    unitPrice: Prisma.Decimal;
    quantity: number;
    totalPrice: Prisma.Decimal;
    designSelectionsSnapshot: Prisma.JsonValue;
    printZonesSnapshot: Prisma.JsonValue;
    designPlacementsSnapshot: Prisma.JsonValue;
    priceBreakdownSnapshot: Prisma.JsonValue;
    product?: {
      slug: string;
      images: Array<{ fileAsset: { publicUrl: string | null } }>;
    } | null;
  }>;
  statusHistory?: Array<{
    id: string;
    previousStatus: string | null;
    newStatus: string;
    note: string | null;
    createdAt: Date;
  }>;
  payments?: Array<{
    id: string;
    provider: string;
    method: string;
    status: string;
    amount: Prisma.Decimal;
    currency: string;
    providerReference: string | null;
  }>;
  shipments?: Array<{
    id: string;
    trackingNumber: string | null;
    courier: string;
    trackingUrl: string | null;
    status: string;
    shippedAt: Date | null;
    deliveredAt: Date | null;
  }>;
  productionJob?: {
    id: string;
    status: string;
    updatedAt: Date;
  } | null;
}) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    source: order.source,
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
    deliveryLocationId: order.deliveryLocationId ?? null,
    deliveryLocationNameSnapshot: order.deliveryLocationNameSnapshot ?? null,
    deliveryLatitude: order.deliveryLatitude ?? null,
    deliveryLongitude: order.deliveryLongitude ?? null,
    deliveryChargesSnapshot: order.deliveryChargesSnapshot ?? null,
    customerNotes: order.customerNotes,
    canCancel: CANCELLABLE_ORDER_STATUSES.has(order.status),
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    items: order.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      variantId: item.variantId,
      productSlug: item.product?.slug ?? null,
      imageUrl: item.product?.images?.[0]?.fileAsset?.publicUrl ?? null,
      productNameSnapshot: item.productNameSnapshot,
      productSkuSnapshot: item.productSkuSnapshot,
      variantSkuSnapshot: item.variantSkuSnapshot,
      selectedAttributesSnapshot: item.selectedAttributesSnapshot,
      unitPrice: Number(item.unitPrice),
      quantity: item.quantity,
      totalPrice: Number(item.totalPrice),
      designSelectionsSnapshot: item.designSelectionsSnapshot,
      printZonesSnapshot: item.printZonesSnapshot,
      designPlacementsSnapshot: item.designPlacementsSnapshot,
      priceBreakdownSnapshot: item.priceBreakdownSnapshot,
    })),
    ...(order.statusHistory ? { statusHistory: order.statusHistory } : {}),
    ...(order.payments
      ? {
          payments: order.payments.map((p) => ({
            ...p,
            amount: Number(p.amount),
          })),
        }
      : {}),
    ...(order.shipments ? { shipments: order.shipments } : {}),
    ...(order.productionJob !== undefined ? { productionJob: order.productionJob } : {}),
  };
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    private readonly inventoryService: InventoryService,
  ) {}

  async findCustomerOrders(userId: string, query: CustomerOrderQueryDto) {
    const { page, limit, status } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.OrderWhereInput = {
      customerId: userId,
      ...(status ? { status } : {}),
    };

    const [orders, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          items: {
            include: {
              product: {
                select: {
                  slug: true,
                  images: {
                    orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
                    take: 1,
                    select: { fileAsset: { select: { publicUrl: true } } },
                  },
                },
              },
            },
          },
          statusHistory: { orderBy: { createdAt: 'asc' } },
        },
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      data: orders.map(serializeOrder),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async findCustomerOrder(userId: string, orderNumberOrId: string) {
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        orderNumberOrId,
      );

    const order = await this.prisma.order.findFirst({
      where: {
        customerId: userId,
        ...(isUuid
          ? { OR: [{ orderNumber: orderNumberOrId }, { id: orderNumberOrId }] }
          : { orderNumber: orderNumberOrId }),
      },
      include: {
        items: {
          include: {
            product: {
              select: {
                slug: true,
                images: {
                  orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
                  take: 1,
                  select: { fileAsset: { select: { publicUrl: true } } },
                },
              },
            },
          },
        },
        statusHistory: { orderBy: { createdAt: 'asc' } },
        payments: true,
        shipments: { orderBy: { createdAt: 'desc' } },
        productionJob: {
          select: { id: true, status: true, updatedAt: true },
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return serializeOrder(order);
  }

  async cancelCustomerOrder(userId: string, orderId: string, dto: CancelOrderDto) {
    const cancelled = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id: orderId, customerId: userId },
        include: { items: true },
      });

      if (!order) {
        throw new NotFoundException('Order not found');
      }

      if (!CANCELLABLE_ORDER_STATUSES.has(order.status)) {
        throw new BadRequestException(
          `Order in status "${order.status}" can no longer be cancelled by customer`,
        );
      }

      const reason = dto.reason?.trim() || 'Cancelled by customer';

      await this.inventoryService.releaseOrderReservationsInTx(
        tx,
        order.id,
        order.orderNumber,
        order.items,
        userId,
      );

      const updated = await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.CANCELLED,
          fulfillmentStatus: FulfillmentStatus.CANCELLED,
          statusHistory: {
            create: {
              previousStatus: order.status,
              newStatus: OrderStatus.CANCELLED,
              changedByUserId: userId,
              note: reason,
            },
          },
        },
        include: {
          items: {
            include: {
              product: {
                select: {
                  slug: true,
                  images: {
                    orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
                    take: 1,
                    select: { fileAsset: { select: { publicUrl: true } } },
                  },
                },
              },
            },
          },
          statusHistory: { orderBy: { createdAt: 'asc' } },
          payments: true,
          shipments: true,
          productionJob: { select: { id: true, status: true, updatedAt: true } },
        },
      });

      await this.auditLogs.record(
        {
          actorUserId: userId,
          action: 'ORDER_CANCELLED',
          entityType: 'Order',
          entityId: order.id,
          beforeData: { status: order.status },
          afterData: { status: OrderStatus.CANCELLED, reason },
        },
        tx,
      );

      return updated;
    });

    return serializeOrder(cancelled);
  }

  async listAdminOrders(query: AdminOrderQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();

    const where: Prisma.OrderWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.paymentStatus ? { paymentStatus: query.paymentStatus } : {}),
      ...(query.fulfillmentStatus ? { fulfillmentStatus: query.fulfillmentStatus } : {}),
      ...(query.source ? { source: query.source } : {}),
      ...(search
        ? {
            OR: [
              { orderNumber: { contains: search, mode: 'insensitive' } },
              { customer: { name: { contains: search, mode: 'insensitive' } } },
              { customer: { email: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          customer: { select: { id: true, name: true, email: true, phone: true } },
          items: { select: { id: true, productNameSnapshot: true, quantity: true } },
          productionJob: { select: { id: true, status: true, priority: true } },
          shipments: { select: { id: true, status: true, courier: true, trackingNumber: true } },
        },
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      items: items.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        source: o.source,
        status: o.status,
        paymentStatus: o.paymentStatus,
        fulfillmentStatus: o.fulfillmentStatus,
        paymentMethod: o.paymentMethod,
        currency: o.currency,
        total: Number(o.total),
        customer: o.customer,
        itemCount: o.items.length,
        totalQuantity: o.items.reduce((s, it) => s + it.quantity, 0),
        primaryItemName: o.items[0]?.productNameSnapshot ?? 'Custom order',
        productionJob: o.productionJob,
        latestShipment: o.shipments[0] ?? null,
        createdAt: o.createdAt,
      })),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getAdminOrder(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        customer: { select: { id: true, name: true, email: true, phone: true } },
        enquiry: { select: { id: true, enquiryNumber: true, enquiryType: true } },
        quotation: { select: { id: true, quotationNumber: true, version: true } },
        items: {
          include: {
            product: {
              select: {
                slug: true,
                images: {
                  orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
                  take: 1,
                  select: { fileAsset: { select: { publicUrl: true } } },
                },
              },
            },
          },
        },
        statusHistory: {
          orderBy: { createdAt: 'asc' },
          include: { changedByUser: { select: { id: true, name: true } } },
        },
        payments: { orderBy: { createdAt: 'desc' } },
        shipments: { orderBy: { createdAt: 'desc' } },
        productionJob: {
          include: { assignedTo: { select: { id: true, name: true, email: true } } },
        },
        conversation: { select: { id: true, status: true, lastMessageAt: true } },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return {
      ...serializeOrder(order),
      customer: order.customer,
      enquiry: order.enquiry,
      quotation: order.quotation,
      internalNotes: Array.isArray(order.internalNotes) ? order.internalNotes : [],
      conversation: order.conversation,
    };
  }

  async updateAdminOrderStatus(
    adminUserId: string,
    orderId: string,
    dto: UpdateAdminOrderStatusDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!existing) {
        throw new NotFoundException('Order not found');
      }

      const nextFulfillment =
        dto.fulfillmentStatus ??
        (dto.status === OrderStatus.CANCELLED
          ? FulfillmentStatus.CANCELLED
          : dto.status === OrderStatus.SHIPPED
            ? FulfillmentStatus.SHIPPED
            : dto.status === OrderStatus.DELIVERED
              ? FulfillmentStatus.DELIVERED
              : existing.fulfillmentStatus);

      if (dto.status === OrderStatus.CANCELLED) {
        await this.inventoryService.releaseOrderReservationsInTx(
          tx,
          existing.id,
          existing.orderNumber,
          existing.items,
          adminUserId,
        );
      } else if (
        dto.status === OrderStatus.SHIPPED ||
        dto.status === OrderStatus.DELIVERED
      ) {
        await this.inventoryService.fulfillOrderReservationsInTx(
          tx,
          existing.id,
          existing.orderNumber,
          existing.items,
          adminUserId,
        );
      }

      const updated = await tx.order.update({
        where: { id: orderId },
        data: {
          status: dto.status,
          fulfillmentStatus: nextFulfillment,
          statusHistory: {
            create: {
              previousStatus: existing.status,
              newStatus: dto.status,
              changedByUserId: adminUserId,
              note: dto.note?.trim() || `Admin updated order status to ${dto.status}`,
            },
          },
        },
      });

      await this.auditLogs.record(
        {
          actorUserId: adminUserId,
          action: 'ADMIN_ORDER_STATUS_UPDATED',
          entityType: 'Order',
          entityId: orderId,
          beforeData: { status: existing.status, fulfillmentStatus: existing.fulfillmentStatus },
          afterData: { status: updated.status, fulfillmentStatus: updated.fulfillmentStatus },
        },
        tx,
      );

      return updated;
    });
  }

  async updateAdminPaymentStatus(
    adminUserId: string,
    orderId: string,
    dto: UpdateAdminPaymentStatusDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id: orderId },
        include: { payments: { orderBy: { createdAt: 'desc' }, take: 1 } },
      });
      if (!existing) {
        throw new NotFoundException('Order not found');
      }

      const paidAt = dto.paymentStatus === PaymentStatus.PAID ? new Date() : null;
      const latestPayment = existing.payments[0];
      if (latestPayment) {
        await tx.payment.update({
          where: { id: latestPayment.id },
          data: {
            status: dto.paymentStatus,
            ...(dto.transactionReference?.trim()
              ? { transactionReference: dto.transactionReference.trim() }
              : {}),
            ...(paidAt ? { paidAt } : {}),
          },
        });
      }

      const updated = await tx.order.update({
        where: { id: orderId },
        data: {
          paymentStatus: dto.paymentStatus,
          ...(dto.note?.trim()
            ? {
                statusHistory: {
                  create: {
                    previousStatus: existing.status,
                    newStatus: existing.status,
                    changedByUserId: adminUserId,
                    note: `Payment ${dto.paymentStatus}: ${dto.note.trim()}`,
                  },
                },
              }
            : {}),
        },
      });

      await this.auditLogs.record(
        {
          actorUserId: adminUserId,
          action: 'ADMIN_PAYMENT_STATUS_UPDATED',
          entityType: 'Order',
          entityId: orderId,
          beforeData: { paymentStatus: existing.paymentStatus },
          afterData: {
            paymentStatus: dto.paymentStatus,
            transactionReference: dto.transactionReference?.trim() ?? null,
          },
        },
        tx,
      );

      return updated;
    });
  }

  async addAdminOrderNote(
    adminUserId: string,
    adminName: string,
    orderId: string,
    dto: AddAdminOrderNoteDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({ where: { id: orderId } });
      if (!existing) {
        throw new NotFoundException('Order not found');
      }

      const currentNotes = Array.isArray(existing.internalNotes)
        ? (existing.internalNotes as Array<Record<string, unknown>>)
        : [];
      const newEntry = {
        id: randomUUID(),
        authorId: adminUserId,
        authorName: adminName,
        note: dto.note.trim(),
        createdAt: new Date().toISOString(),
      };
      const nextNotes = [newEntry, ...currentNotes];

      await tx.order.update({
        where: { id: orderId },
        data: { internalNotes: nextNotes as unknown as Prisma.InputJsonValue },
      });

      await this.auditLogs.record(
        {
          actorUserId: adminUserId,
          action: 'ADMIN_ORDER_NOTE_ADDED',
          entityType: 'Order',
          entityId: orderId,
          afterData: newEntry,
        },
        tx,
      );

      return { internalNotes: nextNotes };
    });
  }
}
