import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { InventoryMovementType, ProductStatus } from '../common/enums/domain.enums';
import { slugify } from '../common/utils/slug.util';
import { PrismaService } from '../database/prisma.service';
import {
  CreateVariantDto,
  GenerateVariantsDto,
  SyncAttributesDto,
  UpdateVariantDto,
  VariantQueryDto,
} from './dto/variant.dto';

function cartesian<T>(arrays: T[][]): T[][] {
  return arrays.reduce<T[][]>(
    (acc, curr) => acc.flatMap((a) => curr.map((b) => [...a, b])),
    [[]],
  );
}

@Injectable()
export class ProductVariantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async findPublicByProduct(productId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, status: ProductStatus.ACTIVE, deletedAt: null },
      select: { id: true },
    });
    if (!product) throw new NotFoundException('Product not found');

    const variants = await this.prisma.productVariant.findMany({
      where: { productId, isActive: true },
      orderBy: { sku: 'asc' },
      select: {
        id: true,
        sku: true,
        price: true,
        compareAtPrice: true,
        currency: true,
        stockQuantity: true,
        reservedQuantity: true,
        imageAsset: { select: { id: true, publicUrl: true } },
        attributeValues: {
          select: {
            attributeValue: {
              select: {
                id: true,
                value: true,
                metadata: true,
                attribute: { select: { id: true, name: true, slug: true } },
              },
            },
          },
        },
      },
    });

    return variants.map((v) => ({
      ...v,
      price: Number(v.price),
      compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : null,
      availableStock: Math.max(0, v.stockQuantity - v.reservedQuantity),
    }));
  }

  async findAdminAll(query: VariantQueryDto) {
    const { page, limit, search, productId, isActive, lowStockOnly } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductVariantWhereInput = {
      product: { deletedAt: null },
      ...(productId ? { productId } : {}),
      ...(isActive !== undefined ? { isActive } : {}),
      ...(search?.trim()
        ? {
            OR: [
              { sku: { contains: search.trim(), mode: 'insensitive' } },
              { product: { name: { contains: search.trim(), mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const allMatching = await this.prisma.productVariant.findMany({
      where,
      orderBy: [{ product: { name: 'asc' } }, { sku: 'asc' }],
      include: {
        product: { select: { id: true, name: true, slug: true, skuPrefix: true } },
        attributeValues: {
          include: {
            attributeValue: {
              include: { attribute: { select: { name: true, slug: true } } },
            },
          },
        },
      },
    });

    const filtered = lowStockOnly
      ? allMatching.filter((v) => v.stockQuantity - v.reservedQuantity <= v.lowStockThreshold)
      : allMatching;

    const paged = filtered.slice(skip, skip + limit).map((v) => ({
      ...v,
      price: Number(v.price),
      compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : null,
      availableStock: Math.max(0, v.stockQuantity - v.reservedQuantity),
    }));

    return {
      data: paged,
      meta: {
        page,
        limit,
        total: filtered.length,
        totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
      },
    };
  }

  async syncAttributes(productId: string, dto: SyncAttributesDto, actorUserId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
      include: { attributes: { include: { values: true } } },
    });
    if (!product) throw new NotFoundException('Product not found');

    return this.prisma.$transaction(async (tx) => {
      const incomingSlugs = new Set(dto.attributes.map((a) => slugify(a.name)));

      for (const oldAttr of product.attributes) {
        if (!incomingSlugs.has(oldAttr.slug)) {
          await tx.productAttribute.delete({ where: { id: oldAttr.id } });
        }
      }

      for (let i = 0; i < dto.attributes.length; i++) {
        const attrDto = dto.attributes[i];
        const attrSlug = slugify(attrDto.name);
        const existingAttr = product.attributes.find((a) => a.slug === attrSlug);

        if (!existingAttr) {
          await tx.productAttribute.create({
            data: {
              productId,
              name: attrDto.name.trim(),
              slug: attrSlug,
              displayType: attrDto.displayType ?? 'TEXT',
              sortOrder: i,
              values: {
                create: attrDto.values.map((v, vIdx) => ({
                  value: v.value.trim(),
                  metadata: (v.metadata as Prisma.InputJsonValue) ?? undefined,
                  sortOrder: vIdx,
                })),
              },
            },
          });
        } else {
          await tx.productAttribute.update({
            where: { id: existingAttr.id },
            data: {
              name: attrDto.name.trim(),
              displayType: attrDto.displayType ?? existingAttr.displayType,
              sortOrder: i,
            },
          });

          const incomingValueStrings = new Set(attrDto.values.map((v) => v.value.trim()));
          for (const oldVal of existingAttr.values) {
            if (!incomingValueStrings.has(oldVal.value)) {
              await tx.productAttributeValue.delete({ where: { id: oldVal.id } });
            }
          }

          for (let vIdx = 0; vIdx < attrDto.values.length; vIdx++) {
            const valDto = attrDto.values[vIdx];
            const cleanVal = valDto.value.trim();
            const existingVal = existingAttr.values.find((v) => v.value === cleanVal);
            if (!existingVal) {
              await tx.productAttributeValue.create({
                data: {
                  attributeId: existingAttr.id,
                  value: cleanVal,
                  metadata: (valDto.metadata as Prisma.InputJsonValue) ?? undefined,
                  sortOrder: vIdx,
                },
              });
            } else {
              await tx.productAttributeValue.update({
                where: { id: existingVal.id },
                data: {
                  sortOrder: vIdx,
                  ...(valDto.metadata !== undefined
                    ? { metadata: valDto.metadata as Prisma.InputJsonValue }
                    : {}),
                },
              });
            }
          }
        }
      }

      const updatedAttributes = await tx.productAttribute.findMany({
        where: { productId },
        orderBy: { sortOrder: 'asc' },
        include: { values: { orderBy: { sortOrder: 'asc' } } },
      });

      await this.auditLogs.record(
        {
          actorUserId,
          action: 'PRODUCT_ATTRIBUTES_SYNCED',
          entityType: 'Product',
          entityId: productId,
          afterData: updatedAttributes,
        },
        tx,
      );

      return updatedAttributes;
    });
  }

  async generateVariants(productId: string, dto: GenerateVariantsDto, actorUserId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
      include: {
        attributes: {
          orderBy: { sortOrder: 'asc' },
          include: { values: { orderBy: { sortOrder: 'asc' } } },
        },
        variants: {
          include: { attributeValues: true },
        },
      },
    });
    if (!product) throw new NotFoundException('Product not found');

    const nonEmptyAxes = product.attributes
      .filter((a) => a.values.length > 0)
      .map((a) => a.values);

    if (nonEmptyAxes.length === 0) {
      throw new BadRequestException('Define at least one attribute with values before generating variants');
    }

    const combinations = cartesian(nonEmptyAxes);
    const existingKeys = new Set(
      product.variants.map((v) =>
        v.attributeValues
          .map((av) => av.attributeValueId)
          .sort()
          .join('|'),
      ),
    );
    const existingSkus = new Set(product.variants.map((v) => v.sku));

    const price = dto.defaultPrice ?? Number(product.basePrice);
    const stock = dto.defaultStock ?? 0;

    return this.prisma.$transaction(async (tx) => {
      const created = [];

      for (const combo of combinations) {
        const key = combo
          .map((v) => v.id)
          .sort()
          .join('|');
        if (existingKeys.has(key)) continue;

        const codeParts = combo.map((v) =>
          v.value
            .replace(/[^a-zA-Z0-9]/g, '')
            .slice(0, 4)
            .toUpperCase() || 'X',
        );
        let sku = `${product.skuPrefix}-${codeParts.join('-')}`;
        let suffix = 1;
        while (existingSkus.has(sku)) {
          sku = `${product.skuPrefix}-${codeParts.join('-')}-${suffix++}`;
        }
        existingSkus.add(sku);

        const variant = await tx.productVariant.create({
          data: {
            productId,
            sku,
            price,
            currency: product.currency,
            stockQuantity: stock,
            reservedQuantity: 0,
            isActive: true,
            attributeValues: {
              create: combo.map((val) => ({ attributeValueId: val.id })),
            },
          },
        });

        if (stock > 0) {
          await tx.inventoryMovement.create({
            data: {
              productVariantId: variant.id,
              movementType: InventoryMovementType.INITIAL_STOCK,
              quantityDelta: stock,
              reservedDelta: 0,
              referenceType: 'ProductVariant',
              referenceId: variant.id,
              note: 'Initial stock on variant generation',
              createdByUserId: actorUserId,
            },
          });
        }

        created.push(variant);
      }

      await this.auditLogs.record(
        {
          actorUserId,
          action: 'PRODUCT_VARIANTS_GENERATED',
          entityType: 'Product',
          entityId: productId,
          metadata: { createdCount: created.length },
        },
        tx,
      );

      return { createdCount: created.length, variants: created };
    });
  }

  async createVariant(dto: CreateVariantDto, actorUserId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id: dto.productId, deletedAt: null },
    });
    if (!product) throw new NotFoundException('Product not found');

    const stock = dto.stockQuantity ?? 0;

    return this.prisma.$transaction(async (tx) => {
      const variant = await tx.productVariant.create({
        data: {
          productId: dto.productId,
          sku: dto.sku.trim().toUpperCase(),
          price: dto.price,
          compareAtPrice: dto.compareAtPrice ?? null,
          currency: product.currency,
          stockQuantity: stock,
          reservedQuantity: 0,
          lowStockThreshold: dto.lowStockThreshold ?? 10,
          imageAssetId: dto.imageAssetId ?? null,
          isActive: dto.isActive ?? true,
          ...(dto.attributeValueIds?.length
            ? {
                attributeValues: {
                  create: dto.attributeValueIds.map((attributeValueId) => ({ attributeValueId })),
                },
              }
            : {}),
        },
      });

      if (stock > 0) {
        await tx.inventoryMovement.create({
          data: {
            productVariantId: variant.id,
            movementType: InventoryMovementType.INITIAL_STOCK,
            quantityDelta: stock,
            reservedDelta: 0,
            referenceType: 'ProductVariant',
            referenceId: variant.id,
            note: 'Initial stock on variant creation',
            createdByUserId: actorUserId,
          },
        });
      }

      await this.auditLogs.record(
        {
          actorUserId,
          action: 'VARIANT_CREATED',
          entityType: 'ProductVariant',
          entityId: variant.id,
          afterData: variant,
        },
        tx,
      );

      return variant;
    });
  }

  async updateVariant(id: string, dto: UpdateVariantDto, actorUserId: string) {
    const existing = await this.prisma.productVariant.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Variant not found');

    if (dto.stockQuantity !== undefined && dto.stockQuantity < existing.reservedQuantity) {
      throw new BadRequestException(
        `Stock cannot be reduced below reserved quantity (${existing.reservedQuantity})`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.productVariant.update({
        where: { id },
        data: {
          ...(dto.sku !== undefined ? { sku: dto.sku.trim().toUpperCase() } : {}),
          ...(dto.price !== undefined ? { price: dto.price } : {}),
          ...(dto.compareAtPrice !== undefined ? { compareAtPrice: dto.compareAtPrice } : {}),
          ...(dto.stockQuantity !== undefined ? { stockQuantity: dto.stockQuantity } : {}),
          ...(dto.lowStockThreshold !== undefined ? { lowStockThreshold: dto.lowStockThreshold } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
          ...(dto.imageAssetId !== undefined ? { imageAssetId: dto.imageAssetId } : {}),
        },
      });

      if (dto.stockQuantity !== undefined && dto.stockQuantity !== existing.stockQuantity) {
        await tx.inventoryMovement.create({
          data: {
            productVariantId: id,
            movementType: InventoryMovementType.MANUAL_CORRECTION,
            quantityDelta: dto.stockQuantity - existing.stockQuantity,
            reservedDelta: 0,
            referenceType: 'ProductVariant',
            referenceId: id,
            note: 'Updated via variant editor',
            createdByUserId: actorUserId,
          },
        });
      }

      await this.auditLogs.record(
        {
          actorUserId,
          action: 'VARIANT_UPDATED',
          entityType: 'ProductVariant',
          entityId: id,
          beforeData: existing,
          afterData: updated,
        },
        tx,
      );

      return updated;
    });
  }
}
