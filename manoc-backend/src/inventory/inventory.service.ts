import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { InventoryMovementType } from '../common/enums/domain.enums';
import { CatalogCacheService } from '../common/services/catalog-cache.service';
import { PrismaService } from '../database/prisma.service';
import {
  AdminInventoryQueryDto,
  CreateInventoryAdjustmentDto,
  InventoryMovementsQueryDto,
} from './dto/inventory.dto';

const ALLOWED_MANUAL_MOVEMENTS = new Set<string>([
  InventoryMovementType.INITIAL_STOCK,
  InventoryMovementType.STOCK_ADDITION,
  InventoryMovementType.STOCK_REDUCTION,
  InventoryMovementType.MANUAL_CORRECTION,
]);

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    @Optional() private readonly cache?: CatalogCacheService,
  ) {}

  async listInventory(query: AdminInventoryQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const search = query.search?.trim();

    const where: Prisma.ProductVariantWhereInput = {
      product: { deletedAt: null },
      ...(search
        ? {
            OR: [
              { sku: { contains: search, mode: 'insensitive' } },
              { product: { name: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const allVariants = await this.prisma.productVariant.findMany({
      where,
      orderBy: [{ stockQuantity: 'asc' }, { sku: 'asc' }],
      include: {
        product: { select: { id: true, name: true, slug: true, status: true } },
        attributeValues: {
          include: {
            attributeValue: {
              include: { attribute: { select: { name: true } } },
            },
          },
        },
      },
    });

    const mapped = allVariants.map((v) => {
      const available = Math.max(0, v.stockQuantity - v.reservedQuantity);
      const lowStock = available <= v.lowStockThreshold;
      return {
        id: v.id,
        sku: v.sku,
        isActive: v.isActive,
        price: Number(v.price),
        stockQuantity: v.stockQuantity,
        reservedQuantity: v.reservedQuantity,
        availableStock: available,
        lowStockThreshold: v.lowStockThreshold,
        lowStock,
        product: v.product,
        attributes: v.attributeValues.map((av) => ({
          attribute: av.attributeValue.attribute.name,
          value: av.attributeValue.value,
        })),
      };
    });

    const filtered = query.lowStockOnly ? mapped.filter((v) => v.lowStock) : mapped;
    const total = filtered.length;
    const items = filtered.slice((page - 1) * limit, page * limit);

    return {
      items,
      summary: {
        totalSkus: mapped.length,
        totalOnHand: mapped.reduce((s, v) => s + v.stockQuantity, 0),
        totalReserved: mapped.reduce((s, v) => s + v.reservedQuantity, 0),
        lowStockCount: mapped.filter((v) => v.lowStock).length,
      },
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async listMovements(query: InventoryMovementsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 30;

    const where: Prisma.InventoryMovementWhereInput = {
      ...(query.productVariantId ? { productVariantId: query.productVariantId } : {}),
      ...(query.movementType ? { movementType: query.movementType } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.inventoryMovement.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          productVariant: {
            select: {
              id: true,
              sku: true,
              product: { select: { id: true, name: true } },
            },
          },
          createdByUser: { select: { id: true, name: true, email: true } },
        },
      }),
      this.prisma.inventoryMovement.count({ where }),
    ]);

    return { items, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async createAdjustment(adminUserId: string, dto: CreateInventoryAdjustmentDto) {
    if (!ALLOWED_MANUAL_MOVEMENTS.has(dto.movementType)) {
      throw new BadRequestException(
        `Movement type "${dto.movementType}" cannot be applied manually`,
      );
    }
    if (dto.quantityDelta === 0) {
      throw new BadRequestException('quantityDelta must be non-zero');
    }
    if (dto.movementType === InventoryMovementType.STOCK_ADDITION && dto.quantityDelta < 0) {
      throw new BadRequestException('STOCK_ADDITION requires a positive quantityDelta');
    }
    if (dto.movementType === InventoryMovementType.STOCK_REDUCTION && dto.quantityDelta > 0) {
      throw new BadRequestException('STOCK_REDUCTION requires a negative quantityDelta');
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.productVariant.findUnique({
        where: { id: dto.productVariantId },
        select: { id: true, sku: true, stockQuantity: true, reservedQuantity: true },
      });
      if (!existing) {
        throw new NotFoundException('Product variant not found');
      }

      const updatedRows = await tx.$executeRaw`
        UPDATE "ProductVariant"
        SET "stockQuantity" = "stockQuantity" + ${dto.quantityDelta}, "updatedAt" = NOW()
        WHERE "id" = ${dto.productVariantId}
          AND ("stockQuantity" + ${dto.quantityDelta}) >= "reservedQuantity"
          AND ("stockQuantity" + ${dto.quantityDelta}) >= 0
      `;

      if (updatedRows === 0) {
        throw new BadRequestException(
          `Adjustment would drop stock below active reserved quantity (${existing.reservedQuantity})`,
        );
      }

      const updated = await tx.productVariant.findUniqueOrThrow({
        where: { id: dto.productVariantId },
        select: { id: true, sku: true, stockQuantity: true, reservedQuantity: true },
      });

      const movement = await tx.inventoryMovement.create({
        data: {
          productVariantId: dto.productVariantId,
          movementType: dto.movementType,
          quantityDelta: dto.quantityDelta,
          reservedDelta: 0,
          referenceType: 'MANUAL_ADJUSTMENT',
          note: dto.note.trim(),
          createdByUserId: adminUserId,
        },
        include: {
          productVariant: { select: { id: true, sku: true, stockQuantity: true, reservedQuantity: true } },
        },
      });

      await this.auditLogs.record(
        {
          actorUserId: adminUserId,
          action: 'INVENTORY_ADJUSTED',
          entityType: 'ProductVariant',
          entityId: dto.productVariantId,
          beforeData: { stockQuantity: existing.stockQuantity },
          afterData: { stockQuantity: updated.stockQuantity, quantityDelta: dto.quantityDelta },
        },
        tx,
      );

      this.cache?.invalidatePrefix('products:');
      return movement;
    });
  }

  async fulfillOrderReservationsInTx(
    tx: Prisma.TransactionClient,
    orderId: string,
    orderNumber: string,
    items: Array<{ variantId: string | null; quantity: number }>,
    actorUserId: string,
  ) {
    const existingDeduction = await tx.inventoryMovement.count({
      where: {
        referenceType: 'ORDER',
        referenceId: orderId,
        movementType: InventoryMovementType.FULFILLMENT_DEDUCTION,
      },
    });
    if (existingDeduction > 0) return;

    const existingCancellationRelease = await tx.inventoryMovement.count({
      where: {
        referenceType: 'ORDER',
        referenceId: orderId,
        movementType: InventoryMovementType.ORDER_CANCELLATION_RELEASE,
      },
    });
    if (existingCancellationRelease > 0) return;

    for (const item of items) {
      if (!item.variantId) continue;
      await tx.$executeRaw`
        UPDATE "ProductVariant"
        SET
          "stockQuantity" = GREATEST(0, "stockQuantity" - ${item.quantity}),
          "reservedQuantity" = GREATEST(0, "reservedQuantity" - ${item.quantity}),
          "updatedAt" = NOW()
        WHERE "id" = ${item.variantId}
      `;
      await tx.inventoryMovement.create({
        data: {
          productVariantId: item.variantId,
          movementType: InventoryMovementType.FULFILLMENT_DEDUCTION,
          quantityDelta: -item.quantity,
          reservedDelta: -item.quantity,
          referenceType: 'ORDER',
          referenceId: orderId,
          note: `Deducted fulfilled stock for dispatched order ${orderNumber}`,
          createdByUserId: actorUserId,
        },
      });
    }
  }

  async releaseOrderReservationsInTx(
    tx: Prisma.TransactionClient,
    orderId: string,
    orderNumber: string,
    items: Array<{ variantId: string | null; quantity: number }>,
    actorUserId: string,
  ) {
    const alreadyHandled = await tx.inventoryMovement.count({
      where: {
        referenceType: 'ORDER',
        referenceId: orderId,
        movementType: {
          in: [
            InventoryMovementType.ORDER_CANCELLATION_RELEASE,
            InventoryMovementType.FULFILLMENT_DEDUCTION,
          ],
        },
      },
    });
    if (alreadyHandled > 0) return;

    for (const item of items) {
      if (!item.variantId) continue;
      await tx.$executeRaw`
        UPDATE "ProductVariant"
        SET "reservedQuantity" = GREATEST(0, "reservedQuantity" - ${item.quantity}), "updatedAt" = NOW()
        WHERE "id" = ${item.variantId}
      `;
      await tx.inventoryMovement.create({
        data: {
          productVariantId: item.variantId,
          movementType: InventoryMovementType.ORDER_CANCELLATION_RELEASE,
          quantityDelta: 0,
          reservedDelta: -item.quantity,
          referenceType: 'ORDER',
          referenceId: orderId,
          note: `Released reserved stock for cancelled order ${orderNumber}`,
          createdByUserId: actorUserId,
        },
      });
    }
  }
}
