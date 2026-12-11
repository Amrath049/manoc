import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { ProductStatus } from '../common/enums/domain.enums';
import { CatalogCacheService } from '../common/services/catalog-cache.service';
import { slugify } from '../common/utils/slug.util';
import { PrismaService } from '../database/prisma.service';
import { CreateProductDto, ProductQueryDto, UpdateProductDto } from './dto/product.dto';

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    @Optional() private readonly cache?: CatalogCacheService,
  ) {}

  async findPublicAll(query: ProductQueryDto) {
    const cacheKey = `products:public:list:${JSON.stringify(query)}`;
    const compute = async () => {
    const { page, limit, search, category, minPrice, maxPrice, inStock, isCustomizable, allowCustomerUploads, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      status: ProductStatus.ACTIVE,
      deletedAt: null,
      ...(category && category !== 'all'
        ? { category: { slug: category, isActive: true } }
        : { category: { isActive: true } }),
      ...(search?.trim()
        ? {
            OR: [
              { name: { contains: search.trim(), mode: 'insensitive' } },
              { description: { contains: search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(minPrice !== undefined || maxPrice !== undefined
        ? {
            basePrice: {
              ...(minPrice !== undefined ? { gte: minPrice } : {}),
              ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
            },
          }
        : {}),
      ...(isCustomizable !== undefined ? { isCustomizable } : {}),
      ...(allowCustomerUploads !== undefined ? { allowCustomerUploads } : {}),
      ...(inStock
        ? {
            variants: {
              some: {
                isActive: true,
                stockQuantity: { gt: 0 },
              },
            },
          }
        : {}),
    };

    const orderBy: Prisma.ProductOrderByWithRelationInput =
      sortBy === 'price'
        ? { basePrice: sortOrder === 'asc' ? 'asc' : 'desc' }
        : sortBy === 'newest'
          ? { createdAt: 'desc' }
          : sortBy === 'name'
            ? { name: sortOrder === 'asc' ? 'asc' : 'desc' }
            : { popularityScore: 'desc' };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        select: {
          id: true,
          name: true,
          slug: true,
          badge: true,
          basePrice: true,
          currency: true,
          isCustomizable: true,
          allowPredefinedDesigns: true,
          allowCustomerUploads: true,
          popularityScore: true,
          category: {
            select: { id: true, name: true, slug: true },
          },
          images: {
            orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
            take: 2,
            select: {
              altText: true,
              fileAsset: { select: { id: true, publicUrl: true } },
            },
          },
          attributes: {
            orderBy: { sortOrder: 'asc' },
            select: {
              name: true,
              slug: true,
              values: {
                orderBy: { sortOrder: 'asc' },
                select: { value: true, metadata: true },
              },
            },
          },
          variants: {
            where: { isActive: true },
            select: {
              price: true,
              stockQuantity: true,
              reservedQuantity: true,
            },
          },
        },
      }),
      this.prisma.product.count({ where }),
    ]);

    const cards = items.map((p) => {
      const prices = p.variants.map((v) => Number(v.price));
      const startingPrice = prices.length ? Math.min(...prices) : Number(p.basePrice);
      const inStockFlag = p.variants.some((v) => v.stockQuantity - v.reservedQuantity > 0);
      return {
        id: p.id,
        name: p.name,
        slug: p.slug,
        badge: p.badge,
        startingPrice,
        currency: p.currency,
        isCustomizable: p.isCustomizable,
        allowPredefinedDesigns: p.allowPredefinedDesigns,
        allowCustomerUploads: p.allowCustomerUploads,
        category: p.category,
        primaryImage: p.images[0]?.fileAsset?.publicUrl ?? null,
        popularityScore: p.popularityScore,
        attributes: p.attributes,
        inStock: inStockFlag,
        variantCount: p.variants.length,
      };
    });

    return {
      data: cards,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
    };

    return this.cache ? this.cache.getOrSet(cacheKey, 45, compute) : compute();
  }

  async findPublicBySlug(slug: string) {
    const compute = async () => {
    const product = await this.prisma.product.findFirst({
      where: {
        slug,
        status: ProductStatus.ACTIVE,
        deletedAt: null,
        category: { isActive: true },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        skuPrefix: true,
        basePrice: true,
        currency: true,
        hasVariants: true,
        isCustomizable: true,
        allowPredefinedDesigns: true,
        allowCustomerUploads: true,
        badge: true,
        specifications: true,
        careInstructions: true,
        category: { select: { id: true, name: true, slug: true } },
        images: {
          orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          select: {
            id: true,
            altText: true,
            isPrimary: true,
            sortOrder: true,
            fileAsset: { select: { id: true, publicUrl: true } },
          },
        },
        attributes: {
          orderBy: { sortOrder: 'asc' },
          select: {
            id: true,
            name: true,
            slug: true,
            displayType: true,
            values: {
              orderBy: { sortOrder: 'asc' },
              select: { id: true, value: true, metadata: true },
            },
          },
        },
        variants: {
          where: { isActive: true },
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
                attributeValueId: true,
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
        },
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return {
      ...product,
      basePrice: Number(product.basePrice),
      variants: product.variants.map((v) => ({
        ...v,
        price: Number(v.price),
        compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : null,
        availableStock: Math.max(0, v.stockQuantity - v.reservedQuantity),
      })),
    };
    };

    return this.cache
      ? this.cache.getOrSet(`products:public:slug:${slug}`, 45, compute)
      : compute();
  }

  async findAdminAll(query: ProductQueryDto) {
    const { page, limit, search, categoryId, status } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      deletedAt: null,
      ...(categoryId ? { categoryId } : {}),
      ...(status ? { status } : {}),
      ...(search?.trim()
        ? {
            OR: [
              { name: { contains: search.trim(), mode: 'insensitive' } },
              { skuPrefix: { contains: search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { updatedAt: 'desc' },
        include: {
          category: { select: { id: true, name: true, slug: true } },
          images: {
            orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
            take: 1,
            include: { fileAsset: { select: { id: true, publicUrl: true } } },
          },
          _count: {
            select: { variants: true },
          },
        },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      data: items.map((p) => ({
        ...p,
        basePrice: Number(p.basePrice),
      })),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async findAdminById(id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
      include: {
        category: true,
        images: {
          orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          include: { fileAsset: { select: { id: true, publicUrl: true, originalFilename: true } } },
        },
        attributes: {
          orderBy: { sortOrder: 'asc' },
          include: { values: { orderBy: { sortOrder: 'asc' } } },
        },
        variants: {
          orderBy: { sku: 'asc' },
          include: {
            imageAsset: { select: { id: true, publicUrl: true } },
            attributeValues: {
              include: {
                attributeValue: {
                  include: { attribute: { select: { id: true, name: true, slug: true } } },
                },
              },
            },
          },
        },
        customizationConfig: true,
        printZones: { include: { printZone: true, printProfile: true } },
        printSizes: { include: { printSize: true, printZone: true } },
        compatibleDesigns: { include: { design: { select: { id: true, name: true, status: true } } } },
      },
    });

    if (!product) throw new NotFoundException('Product not found');
    return {
      ...product,
      basePrice: Number(product.basePrice),
      variants: product.variants.map((v) => ({
        ...v,
        price: Number(v.price),
        compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : null,
      })),
    };
  }

  async create(dto: CreateProductDto, actorUserId: string) {
    const category = await this.prisma.category.findUnique({ where: { id: dto.categoryId } });
    if (!category) throw new BadRequestException('Invalid categoryId');

    const slug = slugify(dto.slug || dto.name);

    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          name: dto.name.trim(),
          slug,
          description: dto.description.trim(),
          skuPrefix: dto.skuPrefix.trim().toUpperCase(),
          categoryId: dto.categoryId,
          status: dto.status ?? ProductStatus.DRAFT,
          basePrice: dto.basePrice,
          currency: 'INR',
          hasVariants: dto.hasVariants ?? true,
          isCustomizable: dto.isCustomizable ?? false,
          allowPredefinedDesigns: dto.allowPredefinedDesigns ?? false,
          allowCustomerUploads: dto.allowCustomerUploads ?? false,
          badge: dto.badge?.trim() ?? null,
          specifications: (dto.specifications as Prisma.InputJsonValue) ?? undefined,
          careInstructions: dto.careInstructions?.trim() ?? null,
          images: dto.images?.length
            ? {
                create: dto.images.map((img, idx) => ({
                  fileAssetId: img.fileAssetId,
                  altText: img.altText?.trim() ?? null,
                  isPrimary: img.isPrimary ?? idx === 0,
                  sortOrder: img.sortOrder ?? idx,
                })),
              }
            : undefined,
          customizationConfig: {
            create: {
              allowPredefinedDesigns: dto.allowPredefinedDesigns ?? false,
              allowCustomerUploads: dto.allowCustomerUploads ?? false,
              maxDesignsPerProduct: 2,
              isEnabled: dto.isCustomizable ?? false,
            },
          },
        },
      });

      if (dto.attributes?.length) {
        for (let aIdx = 0; aIdx < dto.attributes.length; aIdx++) {
          const attr = dto.attributes[aIdx];
          await tx.productAttribute.create({
            data: {
              productId: product.id,
              name: attr.name.trim(),
              slug: slugify(attr.name),
              displayType: attr.displayType ?? 'TEXT',
              sortOrder: aIdx,
              values: {
                create: attr.values.map((val, vIdx) => ({
                  value: val.value.trim(),
                  metadata: (val.metadata as Prisma.InputJsonValue) ?? undefined,
                  sortOrder: vIdx,
                })),
              },
            },
          });
        }
      }

      await this.auditLogs.record(
        {
          actorUserId,
          action: 'PRODUCT_CREATED',
          entityType: 'Product',
          entityId: product.id,
          afterData: product,
        },
        tx,
      );

      this.cache?.invalidatePrefix('products:');
      return product;
    });
  }

  async update(id: string, dto: UpdateProductDto, actorUserId: string) {
    const existing = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Product not found');

    if (dto.categoryId) {
      const cat = await this.prisma.category.findUnique({ where: { id: dto.categoryId } });
      if (!cat) throw new BadRequestException('Invalid categoryId');
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.images !== undefined) {
        await tx.productImage.deleteMany({ where: { productId: id } });
      }

      const updated = await tx.product.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.slug !== undefined ? { slug: slugify(dto.slug) } : {}),
          ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
          ...(dto.skuPrefix !== undefined ? { skuPrefix: dto.skuPrefix.trim().toUpperCase() } : {}),
          ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.basePrice !== undefined ? { basePrice: dto.basePrice } : {}),
          ...(dto.hasVariants !== undefined ? { hasVariants: dto.hasVariants } : {}),
          ...(dto.isCustomizable !== undefined ? { isCustomizable: dto.isCustomizable } : {}),
          ...(dto.allowPredefinedDesigns !== undefined
            ? { allowPredefinedDesigns: dto.allowPredefinedDesigns }
            : {}),
          ...(dto.allowCustomerUploads !== undefined
            ? { allowCustomerUploads: dto.allowCustomerUploads }
            : {}),
          ...(dto.badge !== undefined ? { badge: dto.badge?.trim() ?? null } : {}),
          ...(dto.specifications !== undefined
            ? {
                specifications:
                  dto.specifications === null
                    ? Prisma.DbNull
                    : (dto.specifications as Prisma.InputJsonValue),
              }
            : {}),
          ...(dto.careInstructions !== undefined
            ? { careInstructions: dto.careInstructions?.trim() ?? null }
            : {}),
          ...(dto.images !== undefined && dto.images.length > 0
            ? {
                images: {
                  create: dto.images.map((img, idx) => ({
                    fileAssetId: img.fileAssetId,
                    altText: img.altText?.trim() ?? null,
                    isPrimary: img.isPrimary ?? idx === 0,
                    sortOrder: img.sortOrder ?? idx,
                  })),
                },
              }
            : {}),
        },
      });

      await this.auditLogs.record(
        {
          actorUserId,
          action: 'PRODUCT_UPDATED',
          entityType: 'Product',
          entityId: id,
          beforeData: existing,
          afterData: updated,
        },
        tx,
      );

      this.cache?.invalidatePrefix('products:');
      return updated;
    });
  }

  async archive(id: string, actorUserId: string) {
    const existing = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Product not found');

    return this.prisma.$transaction(async (tx) => {
      const archived = await tx.product.update({
        where: { id },
        data: {
          status: ProductStatus.ARCHIVED,
          deletedAt: new Date(),
        },
      });

      await this.auditLogs.record(
        {
          actorUserId,
          action: 'PRODUCT_ARCHIVED',
          entityType: 'Product',
          entityId: id,
          beforeData: existing,
          afterData: archived,
        },
        tx,
      );

      this.cache?.invalidatePrefix('products:');
      return { archived: true };
    });
  }
}
