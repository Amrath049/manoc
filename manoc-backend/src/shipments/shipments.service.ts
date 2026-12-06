import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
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
import {
  AdminShipmentQueryDto,
  CreateShipmentDto,
  UpdateShipmentDto,
} from './dto/shipment.dto';

const DISPATCHED_STATUSES = new Set<string>([
  ShipmentStatus.SHIPPED,
  ShipmentStatus.IN_TRANSIT,
  ShipmentStatus.OUT_FOR_DELIVERY,
  ShipmentStatus.DELIVERED,
]);

@Injectable()
export class ShipmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventoryService: InventoryService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async listShipments(query: AdminShipmentQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const search = query.search?.trim();

    const where: Prisma.ShipmentWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.orderId ? { orderId: query.orderId } : {}),
      ...(search
        ? {
            OR: [
              { trackingNumber: { contains: search, mode: 'insensitive' } },
              { courier: { contains: search, mode: 'insensitive' } },
              { order: { orderNumber: { contains: search, mode: 'insensitive' } } },
              { order: { customer: { name: { contains: search, mode: 'insensitive' } } } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.shipment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              status: true,
              paymentStatus: true,
              paymentMethod: true,
              total: true,
              deliveryAddressSnapshot: true,
              customer: { select: { id: true, name: true, email: true, phone: true } },
            },
          },
        },
      }),
      this.prisma.shipment.count({ where }),
    ]);

    return {
      items: items.map((s) => ({
        ...s,
        codAmount: Number(s.codAmount),
        order: { ...s.order, total: Number(s.order.total) },
      })),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async createShipment(adminUserId: string, dto: CreateShipmentDto) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: dto.orderId },
        include: { items: true },
      });
      if (!order) {
        throw new NotFoundException('Order not found');
      }
      if (order.status === OrderStatus.CANCELLED || order.status === OrderStatus.RETURNED) {
        throw new BadRequestException(
          `Cannot create shipment for order in status "${order.status}"`,
        );
      }

      const status = dto.status ?? ShipmentStatus.READY_TO_SHIP;
      const now = new Date();
      const shippedAt = DISPATCHED_STATUSES.has(status) ? now : null;
      const deliveredAt = status === ShipmentStatus.DELIVERED ? now : null;
      const defaultCod =
        order.paymentMethod === PaymentMethod.COD && order.paymentStatus !== PaymentStatus.PAID
          ? Number(order.total)
          : 0;

      const shipment = await tx.shipment.create({
        data: {
          orderId: dto.orderId,
          courier: dto.courier.trim(),
          trackingNumber: dto.trackingNumber?.trim() || null,
          trackingUrl: dto.trackingUrl?.trim() || null,
          status,
          codAmount: dto.codAmount ?? defaultCod,
          shippedAt,
          deliveredAt,
          notes: dto.notes?.trim() || null,
        },
      });

      if (DISPATCHED_STATUSES.has(status)) {
        await this.inventoryService.fulfillOrderReservationsInTx(
          tx,
          order.id,
          order.orderNumber,
          order.items,
          adminUserId,
        );
        const nextOrderStatus =
          status === ShipmentStatus.DELIVERED ? OrderStatus.DELIVERED : OrderStatus.SHIPPED;
        const nextFulfillment =
          status === ShipmentStatus.DELIVERED
            ? FulfillmentStatus.DELIVERED
            : FulfillmentStatus.SHIPPED;

        await tx.order.update({
          where: { id: order.id },
          data: {
            status: nextOrderStatus,
            fulfillmentStatus: nextFulfillment,
            statusHistory: {
              create: {
                previousStatus: order.status,
                newStatus: nextOrderStatus,
                changedByUserId: adminUserId,
                note: dto.trackingNumber?.trim()
                  ? `Dispatched via ${dto.courier.trim()} (${dto.trackingNumber.trim()})`
                  : `Shipment status set to ${status}`,
              },
            },
          },
        });
      } else if (order.fulfillmentStatus === FulfillmentStatus.UNFULFILLED) {
        await tx.order.update({
          where: { id: order.id },
          data: { fulfillmentStatus: FulfillmentStatus.READY_TO_SHIP },
        });
      }

      await this.auditLogs.record(
        {
          actorUserId: adminUserId,
          action: 'SHIPMENT_CREATED',
          entityType: 'Shipment',
          entityId: shipment.id,
          afterData: {
            orderId: order.id,
            courier: shipment.courier,
            trackingNumber: shipment.trackingNumber,
            status: shipment.status,
          },
        },
        tx,
      );

      return shipment;
    });
  }

  async updateShipment(adminUserId: string, id: string, dto: UpdateShipmentDto) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.shipment.findUnique({
        where: { id },
        include: {
          order: {
            include: {
              items: true,
              payments: { orderBy: { createdAt: 'desc' }, take: 1 },
            },
          },
        },
      });
      if (!existing) {
        throw new NotFoundException('Shipment not found');
      }

      const nextStatus = dto.status ?? existing.status;
      const now = new Date();
      const shippedAt =
        existing.shippedAt ?? (DISPATCHED_STATUSES.has(nextStatus) ? now : null);
      const deliveredAt =
        nextStatus === ShipmentStatus.DELIVERED ? existing.deliveredAt ?? now : existing.deliveredAt;

      const updated = await tx.shipment.update({
        where: { id },
        data: {
          ...(dto.courier ? { courier: dto.courier.trim() } : {}),
          ...(dto.trackingNumber !== undefined
            ? { trackingNumber: dto.trackingNumber?.trim() || null }
            : {}),
          ...(dto.trackingUrl !== undefined
            ? { trackingUrl: dto.trackingUrl?.trim() || null }
            : {}),
          status: nextStatus,
          ...(dto.codAmount !== undefined ? { codAmount: dto.codAmount } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
          shippedAt,
          deliveredAt,
        },
      });

      const order = existing.order;
      if (DISPATCHED_STATUSES.has(nextStatus)) {
        await this.inventoryService.fulfillOrderReservationsInTx(
          tx,
          order.id,
          order.orderNumber,
          order.items,
          adminUserId,
        );
      }

      let nextOrderStatus = order.status;
      let nextFulfillment = order.fulfillmentStatus;
      let nextPaymentStatus = order.paymentStatus;

      if (nextStatus === ShipmentStatus.DELIVERED) {
        nextOrderStatus = OrderStatus.DELIVERED;
        nextFulfillment = FulfillmentStatus.DELIVERED;
        if (dto.markCodPaid) {
          nextPaymentStatus = PaymentStatus.PAID;
          const latestPayment = order.payments[0];
          if (latestPayment && latestPayment.status !== PaymentStatus.PAID) {
            await tx.payment.update({
              where: { id: latestPayment.id },
              data: { status: PaymentStatus.PAID, paidAt: now },
            });
          }
        }
      } else if (nextStatus === ShipmentStatus.RETURNED) {
        nextOrderStatus = OrderStatus.RETURNED;
      } else if (DISPATCHED_STATUSES.has(nextStatus) && order.status !== OrderStatus.DELIVERED) {
        nextOrderStatus = OrderStatus.SHIPPED;
        nextFulfillment = FulfillmentStatus.SHIPPED;
      }

      if (
        nextOrderStatus !== order.status ||
        nextFulfillment !== order.fulfillmentStatus ||
        nextPaymentStatus !== order.paymentStatus
      ) {
        await tx.order.update({
          where: { id: order.id },
          data: {
            status: nextOrderStatus,
            fulfillmentStatus: nextFulfillment,
            paymentStatus: nextPaymentStatus,
            ...(nextOrderStatus !== order.status
              ? {
                  statusHistory: {
                    create: {
                      previousStatus: order.status,
                      newStatus: nextOrderStatus,
                      changedByUserId: adminUserId,
                      note: `Shipment updated to ${nextStatus}`,
                    },
                  },
                }
              : {}),
          },
        });
      }

      await this.auditLogs.record(
        {
          actorUserId: adminUserId,
          action: 'SHIPMENT_UPDATED',
          entityType: 'Shipment',
          entityId: id,
          beforeData: { status: existing.status, trackingNumber: existing.trackingNumber },
          afterData: {
            status: updated.status,
            trackingNumber: updated.trackingNumber,
            markCodPaid: Boolean(dto.markCodPaid),
          },
        },
        tx,
      );

      return updated;
    });
  }
}
