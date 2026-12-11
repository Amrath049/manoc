import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  EnquiryStatus,
  FulfillmentStatus,
  InventoryMovementType,
  MessageType,
  OrderSource,
  OrderStatus,
  PaymentMethod,
  ProductionPriority,
  ProductionStatus,
  QuotationStatus,
} from '../common/enums/domain.enums';
import { IdempotencyService } from '../common/services/idempotency.service';
import { generateReferenceNumber, roundMoney } from '../common/utils/order.util';
import { PrismaService } from '../database/prisma.service';
import { DeliveryLocationsService } from '../delivery-locations/delivery-locations.service';
import { PaymentsService } from '../payments/payments.service';
import { UsersService } from '../users/users.service';
import {
  AdminQuotationQueryDto,
  ConvertQuotationToOrderDto,
  CreateQuotationDto,
  QuotationLineItemDto,
  RejectQuotationDto,
  ReviseQuotationDto,
  UpdateQuotationDto,
} from './dto/quotation.dto';

@Injectable()
export class QuotationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    private readonly paymentsService: PaymentsService,
    private readonly usersService: UsersService,
    private readonly idempotency: IdempotencyService,
    @Optional() private readonly deliveryLocationsService?: DeliveryLocationsService,
  ) {}

  private computeTotals(
    items: Array<{ quantity: number; unitPrice: number }>,
    discountRaw: number,
    taxRaw: number,
    shippingRaw: number,
  ) {
    const discount = roundMoney(discountRaw);
    const tax = roundMoney(taxRaw);
    const shippingCharge = roundMoney(shippingRaw);
    const lineTotals = items.map((it) => roundMoney(it.quantity * it.unitPrice));
    const subtotal = roundMoney(lineTotals.reduce((acc, v) => acc + v, 0));

    if (discount > subtotal) {
      throw new BadRequestException('Quotation discount cannot exceed subtotal');
    }

    const total = roundMoney(subtotal - discount + tax + shippingCharge);
    return { subtotal, discount, tax, shippingCharge, total, lineTotals };
  }

  private async buildLineItemData(
    tx: Prisma.TransactionClient,
    items: QuotationLineItemDto[],
    lineTotals: number[],
  ) {
    const productIds = Array.from(
      new Set(items.map((i) => i.productId).filter((id): id is string => Boolean(id))),
    );
    const variantIds = Array.from(
      new Set(items.map((i) => i.variantId).filter((id): id is string => Boolean(id))),
    );

    const [products, variants] = await Promise.all([
      productIds.length
        ? tx.product.findMany({
            where: { id: { in: productIds } },
            select: { id: true, name: true, slug: true, skuPrefix: true },
          })
        : Promise.resolve([]),
      variantIds.length
        ? tx.productVariant.findMany({
            where: { id: { in: variantIds } },
            include: {
              attributeValues: {
                include: {
                  attributeValue: {
                    include: { attribute: { select: { name: true, slug: true } } },
                  },
                },
              },
            },
          })
        : Promise.resolve([]),
    ]);

    const productById = new Map(products.map((p) => [p.id, p]));
    const variantById = new Map(variants.map((v) => [v.id, v]));

    return items.map((item, idx) => {
      const product = item.productId ? productById.get(item.productId) : undefined;
      if (item.productId && !product) {
        throw new BadRequestException(`Referenced product ${item.productId} not found`);
      }

      const variant = item.variantId ? variantById.get(item.variantId) : undefined;
      if (item.variantId && !variant) {
        throw new BadRequestException(`Referenced variant ${item.variantId} not found`);
      }
      if (variant && item.productId && variant.productId !== item.productId) {
        throw new BadRequestException('Selected variant does not belong to the specified product');
      }

      const unitPrice = roundMoney(item.unitPrice);
      const totalPrice = lineTotals[idx];

      const defaultProductSnapshot = {
        name: product?.name ?? item.label.trim(),
        slug: product?.slug ?? 'custom-item',
        skuPrefix: product?.skuPrefix ?? 'CUSTOM',
        variantSku: variant?.sku ?? 'CUSTOM',
        attributes:
          variant?.attributeValues.map((av) => ({
            attribute: av.attributeValue.attribute.name,
            slug: av.attributeValue.attribute.slug,
            value: av.attributeValue.value,
          })) ?? [],
      };

      return {
        productId: item.productId ?? variant?.productId ?? null,
        variantId: item.variantId ?? null,
        label: item.label.trim(),
        productSnapshot: (item.productSnapshot ??
          defaultProductSnapshot) as unknown as Prisma.InputJsonValue,
        customizationSnapshot: item.customizationSnapshot
          ? (item.customizationSnapshot as unknown as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        quantity: item.quantity,
        unitPrice,
        totalPrice,
        priceBreakdown: (item.priceBreakdown ?? {
          unitPrice,
          quantity: item.quantity,
          totalPrice,
        }) as unknown as Prisma.InputJsonValue,
      };
    });
  }

  private async postEnquirySystemMessage(
    tx: Prisma.TransactionClient,
    enquiryId: string,
    actorUserId: string,
    content: string,
  ) {
    const conversation = await tx.conversation.findUnique({ where: { enquiryId } });
    if (!conversation) return;

    await tx.message.create({
      data: {
        conversationId: conversation.id,
        senderId: actorUserId,
        messageType: MessageType.SYSTEM,
        content,
      },
    });
    await tx.conversation.update({
      where: { id: conversation.id },
      data: { lastMessageAt: new Date() },
    });
  }

  async listAdminQuotations(query: AdminQuotationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.QuotationWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.enquiryId ? { enquiryId: query.enquiryId } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.quotation.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { version: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          enquiry: {
            select: {
              id: true,
              enquiryNumber: true,
              contactName: true,
              contactEmail: true,
              status: true,
            },
          },
          createdByAdmin: { select: { id: true, name: true } },
          items: true,
        },
      }),
      this.prisma.quotation.count({ where }),
    ]);

    return { items, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async createDraftQuotation(adminUserId: string, enquiryId: string, dto: CreateQuotationDto) {
    const validUntil = dto.validUntil ? new Date(dto.validUntil) : null;
    if (validUntil && Number.isNaN(validUntil.getTime())) {
      throw new BadRequestException('Invalid validUntil date');
    }

    const totals = this.computeTotals(
      dto.items,
      dto.discount ?? 0,
      dto.tax ?? 0,
      dto.shippingCharge ?? 0,
    );

    return this.prisma.$transaction(async (tx) => {
      const enquiry = await tx.enquiry.findUnique({
        where: { id: enquiryId },
        include: {
          quotations: {
            orderBy: { version: 'desc' },
            select: { id: true, version: true, status: true, quotationNumber: true },
          },
        },
      });

      if (!enquiry) {
        throw new NotFoundException('Enquiry not found');
      }
      if (
        enquiry.status === EnquiryStatus.CONVERTED ||
        enquiry.status === EnquiryStatus.CANCELLED
      ) {
        throw new BadRequestException(
          `Cannot create a quotation for enquiry in status "${enquiry.status}"`,
        );
      }

      const activeDraft = enquiry.quotations.find((q) => q.status === QuotationStatus.DRAFT);
      if (activeDraft) {
        throw new ConflictException(
          `A DRAFT quotation (v${activeDraft.version}) already exists for this enquiry. Edit or send it first.`,
        );
      }

      const latest = enquiry.quotations[0];
      const nextVersion = (latest?.version ?? 0) + 1;
      const quotationNumber = latest?.quotationNumber ?? `QT-${enquiry.enquiryNumber}`;
      const lineItems = await this.buildLineItemData(tx, dto.items, totals.lineTotals);

      const quotation = await tx.quotation.create({
        data: {
          quotationNumber,
          enquiryId,
          version: nextVersion,
          status: QuotationStatus.DRAFT,
          subtotal: totals.subtotal,
          discount: totals.discount,
          tax: totals.tax,
          shippingCharge: totals.shippingCharge,
          total: totals.total,
          currency: dto.currency?.trim() || 'INR',
          validUntil,
          customerNotes: dto.customerNotes?.trim() || null,
          adminNotes: dto.adminNotes?.trim() || null,
          createdByAdminId: adminUserId,
          items: { create: lineItems },
        },
        include: { items: true },
      });

      if (enquiry.status === EnquiryStatus.SUBMITTED) {
        await tx.enquiry.update({
          where: { id: enquiryId },
          data: { status: EnquiryStatus.UNDER_REVIEW },
        });
      }

      await this.auditLogs.record(
        {
          actorUserId: adminUserId,
          action: 'QUOTATION_DRAFT_CREATED',
          entityType: 'Quotation',
          entityId: quotation.id,
          afterData: {
            quotationNumber: quotation.quotationNumber,
            version: quotation.version,
            total: Number(quotation.total),
          },
        },
        tx,
      );

      return quotation;
    });
  }

  async updateDraftQuotation(adminUserId: string, quotationId: string, dto: UpdateQuotationDto) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.quotation.findUnique({
        where: { id: quotationId },
        include: { items: true },
      });
      if (!existing) {
        throw new NotFoundException('Quotation not found');
      }
      if (existing.status !== QuotationStatus.DRAFT) {
        throw new BadRequestException(
          'Only DRAFT quotations can be edited. Use revise to create a new version.',
        );
      }

      const itemsSource: QuotationLineItemDto[] = dto.items
        ? dto.items
        : existing.items.map((it) => ({
            productId: it.productId ?? undefined,
            variantId: it.variantId ?? undefined,
            label: it.label,
            quantity: it.quantity,
            unitPrice: Number(it.unitPrice),
            productSnapshot: (it.productSnapshot as Record<string, unknown>) ?? undefined,
            customizationSnapshot:
              (it.customizationSnapshot as Record<string, unknown>) ?? undefined,
            priceBreakdown: (it.priceBreakdown as Record<string, unknown>) ?? undefined,
          }));

      const totals = this.computeTotals(
        itemsSource,
        dto.discount ?? Number(existing.discount),
        dto.tax ?? Number(existing.tax),
        dto.shippingCharge ?? Number(existing.shippingCharge),
      );

      let validUntil = existing.validUntil;
      if (dto.validUntil !== undefined) {
        if (dto.validUntil === null) {
          validUntil = null;
        } else {
          const parsed = new Date(dto.validUntil);
          if (Number.isNaN(parsed.getTime())) {
            throw new BadRequestException('Invalid validUntil date');
          }
          validUntil = parsed;
        }
      }

      if (dto.items) {
        await tx.quotationItem.deleteMany({ where: { quotationId } });
        const lineItems = await this.buildLineItemData(tx, dto.items, totals.lineTotals);
        await tx.quotationItem.createMany({
          data: lineItems.map((li) => ({ ...li, quotationId })),
        });
      }

      const updated = await tx.quotation.update({
        where: { id: quotationId },
        data: {
          subtotal: totals.subtotal,
          discount: totals.discount,
          tax: totals.tax,
          shippingCharge: totals.shippingCharge,
          total: totals.total,
          validUntil,
          ...(dto.customerNotes !== undefined
            ? { customerNotes: dto.customerNotes?.trim() || null }
            : {}),
          ...(dto.adminNotes !== undefined ? { adminNotes: dto.adminNotes?.trim() || null } : {}),
        },
        include: { items: true },
      });

      await this.auditLogs.record(
        {
          actorUserId: adminUserId,
          action: 'QUOTATION_DRAFT_UPDATED',
          entityType: 'Quotation',
          entityId: quotationId,
          beforeData: { total: Number(existing.total), discount: Number(existing.discount) },
          afterData: { total: Number(updated.total), discount: Number(updated.discount) },
        },
        tx,
      );

      return updated;
    });
  }

  async sendQuotation(adminUserId: string, quotationId: string) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.quotation.findUnique({
        where: { id: quotationId },
        include: { enquiry: true, items: true },
      });
      if (!existing) {
        throw new NotFoundException('Quotation not found');
      }
      if (existing.status !== QuotationStatus.DRAFT) {
        throw new BadRequestException('Only a DRAFT quotation can be sent to the customer');
      }
      if (existing.items.length === 0) {
        throw new BadRequestException('Cannot send an empty quotation');
      }
      if (existing.validUntil && existing.validUntil <= new Date()) {
        throw new BadRequestException('Quotation validUntil must be in the future before sending');
      }

      await tx.quotation.updateMany({
        where: {
          enquiryId: existing.enquiryId,
          status: QuotationStatus.SENT,
          id: { not: quotationId },
        },
        data: { status: QuotationStatus.SUPERSEDED },
      });

      const sent = await tx.quotation.update({
        where: { id: quotationId },
        data: {
          status: QuotationStatus.SENT,
          sentAt: new Date(),
        },
        include: { items: true },
      });

      if (existing.enquiry.status !== EnquiryStatus.CONVERTED) {
        await tx.enquiry.update({
          where: { id: existing.enquiryId },
          data: { status: EnquiryStatus.QUOTATION_SENT },
        });
      }

      await this.postEnquirySystemMessage(
        tx,
        existing.enquiryId,
        adminUserId,
        `Quotation ${sent.quotationNumber} v${sent.version} sent (${sent.currency} ${Number(sent.total).toFixed(2)}).`,
      );

      await this.auditLogs.record(
        {
          actorUserId: adminUserId,
          action: 'QUOTATION_SENT',
          entityType: 'Quotation',
          entityId: quotationId,
          afterData: {
            quotationNumber: sent.quotationNumber,
            version: sent.version,
            total: Number(sent.total),
          },
        },
        tx,
      );

      return sent;
    });
  }

  async reviseQuotation(adminUserId: string, quotationId: string, dto: ReviseQuotationDto) {
    return this.prisma.$transaction(async (tx) => {
      const source = await tx.quotation.findUnique({
        where: { id: quotationId },
        include: {
          enquiry: true,
          order: { select: { id: true } },
          items: true,
        },
      });
      if (!source) {
        throw new NotFoundException('Quotation not found');
      }
      if (source.order || source.enquiry.status === EnquiryStatus.CONVERTED) {
        throw new BadRequestException('Cannot revise a quotation already converted to an order');
      }
      if (source.status === QuotationStatus.DRAFT) {
        throw new BadRequestException(
          'Current version is already a DRAFT; update it directly instead of revising',
        );
      }

      const maxAgg = await tx.quotation.aggregate({
        where: { enquiryId: source.enquiryId },
        _max: { version: true },
      });
      const nextVersion = (maxAgg._max.version ?? source.version) + 1;

      await tx.quotation.updateMany({
        where: {
          enquiryId: source.enquiryId,
          status: { in: [QuotationStatus.SENT, QuotationStatus.DRAFT] },
        },
        data: { status: QuotationStatus.SUPERSEDED },
      });

      const itemsSource: QuotationLineItemDto[] = dto.items
        ? dto.items
        : source.items.map((it) => ({
            productId: it.productId ?? undefined,
            variantId: it.variantId ?? undefined,
            label: it.label,
            quantity: it.quantity,
            unitPrice: Number(it.unitPrice),
            productSnapshot: (it.productSnapshot as Record<string, unknown>) ?? undefined,
            customizationSnapshot:
              (it.customizationSnapshot as Record<string, unknown>) ?? undefined,
            priceBreakdown: (it.priceBreakdown as Record<string, unknown>) ?? undefined,
          }));

      const totals = this.computeTotals(
        itemsSource,
        dto.discount ?? Number(source.discount),
        dto.tax ?? Number(source.tax),
        dto.shippingCharge ?? Number(source.shippingCharge),
      );

      let validUntil = source.validUntil;
      if (dto.validUntil !== undefined) {
        if (dto.validUntil === null) {
          validUntil = null;
        } else {
          const parsed = new Date(dto.validUntil);
          if (Number.isNaN(parsed.getTime())) {
            throw new BadRequestException('Invalid validUntil date');
          }
          validUntil = parsed;
        }
      }

      const lineItems = await this.buildLineItemData(tx, itemsSource, totals.lineTotals);

      const revised = await tx.quotation.create({
        data: {
          quotationNumber: source.quotationNumber,
          enquiryId: source.enquiryId,
          version: nextVersion,
          status: QuotationStatus.DRAFT,
          subtotal: totals.subtotal,
          discount: totals.discount,
          tax: totals.tax,
          shippingCharge: totals.shippingCharge,
          total: totals.total,
          currency: source.currency,
          validUntil,
          customerNotes:
            dto.customerNotes !== undefined
              ? dto.customerNotes?.trim() || null
              : source.customerNotes,
          adminNotes:
            dto.adminNotes !== undefined ? dto.adminNotes?.trim() || null : source.adminNotes,
          createdByAdminId: adminUserId,
          items: { create: lineItems },
        },
        include: { items: true },
      });

      await this.auditLogs.record(
        {
          actorUserId: adminUserId,
          action: 'QUOTATION_REVISED',
          entityType: 'Quotation',
          entityId: revised.id,
          beforeData: { sourceId: source.id, sourceVersion: source.version, status: source.status },
          afterData: {
            quotationNumber: revised.quotationNumber,
            version: revised.version,
            status: revised.status,
          },
        },
        tx,
      );

      return revised;
    });
  }

  async listCustomerQuotations(userId: string) {
    return this.prisma.quotation.findMany({
      where: {
        status: { not: QuotationStatus.DRAFT },
        enquiry: { customerId: userId },
      },
      orderBy: [{ createdAt: 'desc' }, { version: 'desc' }],
      select: {
        id: true,
        quotationNumber: true,
        enquiryId: true,
        version: true,
        status: true,
        subtotal: true,
        discount: true,
        tax: true,
        shippingCharge: true,
        total: true,
        currency: true,
        validUntil: true,
        customerNotes: true,
        sentAt: true,
        acceptedAt: true,
        rejectedAt: true,
        createdAt: true,
        enquiry: { select: { id: true, enquiryNumber: true, status: true, enquiryType: true } },
        items: true,
        order: { select: { id: true, orderNumber: true, status: true } },
      },
    });
  }

  async getCustomerQuotation(userId: string, quotationId: string) {
    const quotation = await this.prisma.quotation.findFirst({
      where: {
        id: quotationId,
        status: { not: QuotationStatus.DRAFT },
        enquiry: { customerId: userId },
      },
      select: {
        id: true,
        quotationNumber: true,
        enquiryId: true,
        version: true,
        status: true,
        subtotal: true,
        discount: true,
        tax: true,
        shippingCharge: true,
        total: true,
        currency: true,
        validUntil: true,
        customerNotes: true,
        sentAt: true,
        acceptedAt: true,
        rejectedAt: true,
        createdAt: true,
        enquiry: { select: { id: true, enquiryNumber: true, status: true, enquiryType: true } },
        items: true,
        order: { select: { id: true, orderNumber: true, status: true } },
      },
    });

    if (!quotation) {
      throw new NotFoundException('Quotation not found');
    }
    return quotation;
  }

  async acceptQuotation(userId: string, quotationId: string) {
    return this.prisma.$transaction(async (tx) => {
      const quotation = await tx.quotation.findFirst({
        where: {
          id: quotationId,
          enquiry: { customerId: userId },
        },
        include: { enquiry: true, items: true },
      });

      if (!quotation || quotation.status === QuotationStatus.DRAFT) {
        throw new NotFoundException('Quotation not found');
      }
      if (quotation.status !== QuotationStatus.SENT) {
        throw new BadRequestException(
          `Quotation in status "${quotation.status}" cannot be accepted`,
        );
      }

      if (quotation.validUntil && quotation.validUntil < new Date()) {
        await tx.quotation.update({
          where: { id: quotationId },
          data: { status: QuotationStatus.EXPIRED },
        });
        throw new BadRequestException('This quotation has expired');
      }

      const accepted = await tx.quotation.update({
        where: { id: quotationId },
        data: {
          status: QuotationStatus.ACCEPTED,
          acceptedAt: new Date(),
          respondedByUserId: userId,
        },
        include: { items: true },
      });

      await tx.enquiry.update({
        where: { id: quotation.enquiryId },
        data: { status: EnquiryStatus.ACCEPTED },
      });

      await this.postEnquirySystemMessage(
        tx,
        quotation.enquiryId,
        userId,
        `Customer accepted quotation ${quotation.quotationNumber} v${quotation.version}.`,
      );

      await this.auditLogs.record(
        {
          actorUserId: userId,
          action: 'QUOTATION_ACCEPTED',
          entityType: 'Quotation',
          entityId: quotationId,
          afterData: {
            quotationNumber: quotation.quotationNumber,
            version: quotation.version,
          },
        },
        tx,
      );

      return accepted;
    });
  }

  async rejectQuotation(userId: string, quotationId: string, dto: RejectQuotationDto) {
    return this.prisma.$transaction(async (tx) => {
      const quotation = await tx.quotation.findFirst({
        where: {
          id: quotationId,
          enquiry: { customerId: userId },
        },
        include: { enquiry: true },
      });

      if (!quotation || quotation.status === QuotationStatus.DRAFT) {
        throw new NotFoundException('Quotation not found');
      }
      if (quotation.status !== QuotationStatus.SENT) {
        throw new BadRequestException(
          `Quotation in status "${quotation.status}" cannot be rejected`,
        );
      }

      const rejected = await tx.quotation.update({
        where: { id: quotationId },
        data: {
          status: QuotationStatus.REJECTED,
          rejectedAt: new Date(),
          respondedByUserId: userId,
        },
        include: { items: true },
      });

      await tx.enquiry.update({
        where: { id: quotation.enquiryId },
        data: { status: EnquiryStatus.REJECTED },
      });

      const note = dto.reason?.trim()
        ? `Customer rejected quotation ${quotation.quotationNumber} v${quotation.version}: ${dto.reason.trim()}`
        : `Customer rejected quotation ${quotation.quotationNumber} v${quotation.version}.`;
      await this.postEnquirySystemMessage(tx, quotation.enquiryId, userId, note);

      await this.auditLogs.record(
        {
          actorUserId: userId,
          action: 'QUOTATION_REJECTED',
          entityType: 'Quotation',
          entityId: quotationId,
          afterData: {
            quotationNumber: quotation.quotationNumber,
            version: quotation.version,
            reason: dto.reason?.trim() ?? null,
          },
        },
        tx,
      );

      return rejected;
    });
  }

  async convertAcceptedQuotationToOrder(
    userId: string,
    quotationId: string,
    dto: ConvertQuotationToOrderDto,
    idempotencyKeyHeader: string | undefined,
  ) {
    const cleanKey = this.idempotency.requireKey(idempotencyKeyHeader);
    const endpoint = `POST /orders/from-quotation/${quotationId}`;
    const paymentMethod = dto.paymentMethod ?? PaymentMethod.COD;
    const addressSnapshot = await this.usersService.resolveDeliveryAddressSnapshot(
      userId,
      dto.addressId,
      dto.address,
    );

    const lat = dto.latitude ?? addressSnapshot.latitude ?? null;
    const lng = dto.longitude ?? addressSnapshot.longitude ?? null;
    const resolvedDelivery =
      this.deliveryLocationsService && typeof lat === 'number' && typeof lng === 'number'
        ? await this.deliveryLocationsService.resolveByCoordinates(lat, lng)
        : null;
    if (
      this.deliveryLocationsService &&
      typeof lat === 'number' &&
      typeof lng === 'number' &&
      !resolvedDelivery
    ) {
      throw new BadRequestException("Sorry, we currently don't deliver to this location.");
    }

    const requestHash = this.idempotency.computeRequestHash({
      userId,
      quotationId,
      paymentMethod,
      addressSnapshot,
      deliveryLocationId: resolvedDelivery?.deliveryLocationId ?? null,
      customerNotes: dto.customerNotes?.trim() ?? '',
    });

    const replay = await this.idempotency.checkReplay<Record<string, unknown>>(
      cleanKey,
      userId,
      endpoint,
      requestHash,
    );
    if (replay) return replay;

    const quotation = await this.prisma.quotation.findFirst({
      where: {
        id: quotationId,
        enquiry: { customerId: userId },
      },
      include: {
        enquiry: true,
        items: true,
        order: { select: { id: true, orderNumber: true } },
      },
    });

    if (!quotation || quotation.status === QuotationStatus.DRAFT) {
      throw new NotFoundException('Quotation not found');
    }
    if (quotation.order || quotation.enquiry.status === EnquiryStatus.CONVERTED) {
      throw new ConflictException('This quotation has already been converted into an order');
    }
    if (quotation.status !== QuotationStatus.ACCEPTED) {
      throw new BadRequestException('Only an ACCEPTED quotation can be converted to an order');
    }
    if (quotation.validUntil && quotation.validUntil < new Date()) {
      throw new BadRequestException('Accepted quotation has expired and cannot be converted');
    }

    const totalAmount = Number(quotation.total);
    const orderNumber = generateReferenceNumber('MNC');

    const paymentInit = await this.paymentsService.initializeOrderPayment(paymentMethod, {
      orderNumber,
      amount: totalAmount,
      currency: quotation.currency,
      customerId: userId,
    });

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const existingOrder = await tx.order.findUnique({ where: { quotationId } });
        if (existingOrder) {
          throw new ConflictException('This quotation has already been converted into an order');
        }

        const variantItems = quotation.items.filter(
          (item): item is typeof item & { variantId: string } => Boolean(item.variantId),
        );

        for (const item of variantItems) {
          const updatedCount = await tx.$executeRaw`
            UPDATE "ProductVariant"
            SET "reservedQuantity" = "reservedQuantity" + ${item.quantity}, "updatedAt" = NOW()
            WHERE "id" = ${item.variantId}
              AND "isActive" = true
              AND ("stockQuantity" - "reservedQuantity") >= ${item.quantity}
          `;
          if (updatedCount === 0) {
            throw new BadRequestException(
              `Insufficient available stock to convert item "${item.label}"`,
            );
          }
        }

        const order = await tx.order.create({
          data: {
            orderNumber,
            customerId: userId,
            source: OrderSource.QUOTATION,
            quotationId: quotation.id,
            enquiryId: quotation.enquiryId,
            status: OrderStatus.PENDING,
            paymentStatus: paymentInit.status,
            fulfillmentStatus: FulfillmentStatus.UNFULFILLED,
            subtotal: quotation.subtotal,
            discount: quotation.discount,
            tax: quotation.tax,
            shippingCharge: quotation.shippingCharge,
            total: quotation.total,
            currency: quotation.currency,
            paymentMethod: paymentInit.method,
            deliveryAddressSnapshot: {
              ...addressSnapshot,
              ...(lat !== null && lng !== null ? { latitude: lat, longitude: lng } : {}),
              ...(resolvedDelivery
                ? {
                    deliveryLocationId: resolvedDelivery.deliveryLocationId,
                    deliveryLocationName: resolvedDelivery.deliveryLocationName,
                  }
                : {}),
            } as unknown as Prisma.InputJsonValue,
            deliveryLocationId: resolvedDelivery?.deliveryLocationId ?? null,
            deliveryLocationNameSnapshot: resolvedDelivery?.deliveryLocationName ?? null,
            deliveryLatitude: typeof lat === 'number' ? lat : null,
            deliveryLongitude: typeof lng === 'number' ? lng : null,
            deliveryChargesSnapshot: resolvedDelivery
              ? ({
                  deliveryLocationId: resolvedDelivery.deliveryLocationId,
                  deliveryLocationName: resolvedDelivery.deliveryLocationName,
                  defaultDeliveryCharge: resolvedDelivery.defaultDeliveryCharge,
                  breakdown: resolvedDelivery.breakdown,
                  totalDeliveryCharge: Number(quotation.shippingCharge),
                } as unknown as Prisma.InputJsonValue)
              : Prisma.JsonNull,
            customerNotes: dto.customerNotes?.trim() || quotation.customerNotes || null,
            idempotencyKey: cleanKey,
            items: {
              create: quotation.items.map((item) => {
                const snap = (item.productSnapshot ?? {}) as Record<string, unknown>;
                const attrs = Array.isArray(snap.attributes) ? snap.attributes : [];
                return {
                  productId: item.productId,
                  variantId: item.variantId,
                  productNameSnapshot:
                    typeof snap.name === 'string' && snap.name ? snap.name : item.label,
                  productSkuSnapshot:
                    typeof snap.skuPrefix === 'string' && snap.skuPrefix
                      ? snap.skuPrefix
                      : 'QUOTATION',
                  variantSkuSnapshot:
                    typeof snap.variantSku === 'string' && snap.variantSku
                      ? snap.variantSku
                      : 'CUSTOM',
                  selectedAttributesSnapshot: attrs as unknown as Prisma.InputJsonValue,
                  unitPrice: item.unitPrice,
                  quantity: item.quantity,
                  totalPrice: item.totalPrice,
                  designPlacementsSnapshot:
                    item.customizationSnapshot === null
                      ? Prisma.JsonNull
                      : (item.customizationSnapshot as Prisma.InputJsonValue),
                  priceBreakdownSnapshot:
                    item.priceBreakdown === null
                      ? Prisma.JsonNull
                      : (item.priceBreakdown as Prisma.InputJsonValue),
                };
              }),
            },
            statusHistory: {
              create: {
                previousStatus: null,
                newStatus: OrderStatus.PENDING,
                changedByUserId: userId,
                note: `Order created from quotation ${quotation.quotationNumber} v${quotation.version} (${paymentInit.method})`,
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
                notes: `Converted from quotation ${quotation.quotationNumber} v${quotation.version}`,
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

        if (variantItems.length > 0) {
          await tx.inventoryMovement.createMany({
            data: variantItems.map((item) => ({
              productVariantId: item.variantId,
              movementType: InventoryMovementType.ORDER_RESERVATION,
              quantityDelta: 0,
              reservedDelta: item.quantity,
              referenceType: 'ORDER',
              referenceId: order.id,
              note: `Stock reserved for quotation order ${order.orderNumber}`,
              createdByUserId: userId,
            })),
          });
        }

        await tx.enquiry.update({
          where: { id: quotation.enquiryId },
          data: { status: EnquiryStatus.CONVERTED },
        });

        await this.postEnquirySystemMessage(
          tx,
          quotation.enquiryId,
          userId,
          `Order ${order.orderNumber} created from accepted quotation ${quotation.quotationNumber} v${quotation.version}.`,
        );

        await this.auditLogs.record(
          {
            actorUserId: userId,
            action: 'QUOTATION_CONVERTED_TO_ORDER',
            entityType: 'Order',
            entityId: order.id,
            afterData: {
              orderNumber: order.orderNumber,
              quotationId: quotation.id,
              quotationNumber: quotation.quotationNumber,
              version: quotation.version,
              total: Number(order.total),
            },
          },
          tx,
        );

        const responsePayload = {
          order: {
            id: order.id,
            orderNumber: order.orderNumber,
            source: order.source,
            quotationId: order.quotationId,
            enquiryId: order.enquiryId,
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
            customerNotes: order.customerNotes,
            createdAt: order.createdAt,
            items: order.items.map((it) => ({
              id: it.id,
              productNameSnapshot: it.productNameSnapshot,
              variantSkuSnapshot: it.variantSkuSnapshot,
              quantity: it.quantity,
              unitPrice: Number(it.unitPrice),
              totalPrice: Number(it.totalPrice),
            })),
            payments: order.payments.map((p) => ({
              id: p.id,
              provider: p.provider,
              method: p.method,
              status: p.status,
              amount: Number(p.amount),
              currency: p.currency,
              providerReference: p.providerReference,
            })),
          },
          replayed: false,
        };

        await this.idempotency.saveInTransaction(tx, {
          key: cleanKey,
          userId,
          endpoint,
          requestHash,
          responseStatus: 201,
          responseBody: responsePayload,
        });

        return responsePayload;
      });

      return result;
    } catch (err) {
      const raced = await this.idempotency.handleRaceCondition<Record<string, unknown>>(
        err,
        cleanKey,
        userId,
        endpoint,
        requestHash,
      );
      if (raced) return raced;
      throw err;
    }
  }
}
