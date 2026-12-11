import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { DesignStatus, ProductStatus } from '../common/enums/domain.enums';
import { CatalogCacheService } from '../common/services/catalog-cache.service';
import { slugify } from '../common/utils/slug.util';
import { PrismaService } from '../database/prisma.service';
import { CreateDesignDto, DesignQueryDto, UpdateDesignDto } from './dto/design.dto';

@Injectable()
export class DesignsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    @Optional() private readonly cache?: CatalogCacheService,
  ) {}

  async findPublicAll(query: DesignQueryDto) {
    const cacheKey = `designs:public:list:${JSON.stringify(query)}`;
    const compute = async () => {
    const { page, limit, search, category, productId } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.DesignWhereInput = {
      status: DesignStatus.ACTIVE,
      deletedAt: null,
      ...(category && category !== 'All' ? { category } : {}),
      ...(productId
        ? { compatibleProducts: { some: { productId } } }
        : {}),
      ...(search?.trim()
        ? {
            OR: [
              { name: { contains: search.trim(), mode: 'insensitive' } },
              { category: { contains: search.trim(), mode: 'insensitive' } },
              { description: { contains: search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.design.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          slug: true,
          category: true,
          description: true,
          story: true,
          fileAsset: { select: { id: true, publicUrl: true } },
          previewAsset: { select: { id: true, publicUrl: true } },
          compatibleProducts: {
            where: { product: { status: ProductStatus.ACTIVE, deletedAt: null } },
            select: {
              product: {
                select: { id: true, name: true, slug: true, basePrice: true, currency: true },
              },
            },
          },
          compatibleZones: {
            select: { printZone: { select: { id: true, name: true, slug: true, side: true } } },
          },
          compatibleSizes: {
            select: {
              printSize: {
                select: { id: true, name: true, slug: true, width: true, height: true, unit: true },
              },
            },
          },
        },
      }),
      this.prisma.design.count({ where }),
    ]);

    return {
      data: items.map((d) => ({
        ...d,
        artworkUrl: d.previewAsset?.publicUrl ?? d.fileAsset?.publicUrl ?? null,
        compatibleProducts: d.compatibleProducts.map((cp) => ({
          ...cp.product,
          basePrice: Number(cp.product.basePrice),
        })),
        compatibleZones: d.compatibleZones.map((cz) => cz.printZone),
        compatibleSizes: d.compatibleSizes.map((cs) => ({
          ...cs.printSize,
          width: Number(cs.printSize.width),
          height: Number(cs.printSize.height),
        })),
      })),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
    };

    return this.cache ? this.cache.getOrSet(cacheKey, 60, compute) : compute();
  }

  async findPublicById(id: string) {
    const design = await this.prisma.design.findFirst({
      where: { id, status: DesignStatus.ACTIVE, deletedAt: null },
      include: {
        fileAsset: { select: { id: true, publicUrl: true } },
        previewAsset: { select: { id: true, publicUrl: true } },
        compatibleProducts: {
          where: { product: { status: ProductStatus.ACTIVE, deletedAt: null } },
          include: {
            product: {
              select: {
                id: true,
                name: true,
                slug: true,
                basePrice: true,
                currency: true,
                category: { select: { id: true, name: true, slug: true } },
              },
            },
          },
        },
        compatibleZones: { include: { printZone: true } },
        compatibleSizes: { include: { printSize: true } },
      },
    });
    if (!design) throw new NotFoundException('Design not found');

    return {
      ...design,
      artworkUrl: design.previewAsset?.publicUrl ?? design.fileAsset?.publicUrl ?? null,
      compatibleProducts: design.compatibleProducts.map((cp) => ({
        ...cp.product,
        basePrice: Number(cp.product.basePrice),
      })),
      compatibleZones: design.compatibleZones.map((cz) => cz.printZone),
      compatibleSizes: design.compatibleSizes.map((cs) => ({
        ...cs.printSize,
        width: Number(cs.printSize.width),
        height: Number(cs.printSize.height),
      })),
    };
  }

  async findCompatibleForProduct(productId: string) {
    const compute = async () => {
    const product = await this.prisma.product.findFirst({
      where: {
        id: productId,
        status: ProductStatus.ACTIVE,
        deletedAt: null,
        isCustomizable: true,
        allowPredefinedDesigns: true,
      },
      select: { id: true },
    });
    if (!product) {
      return [];
    }

    const designs = await this.prisma.design.findMany({
      where: {
        status: DesignStatus.ACTIVE,
        deletedAt: null,
        compatibleProducts: { some: { productId } },
      },
      include: {
        fileAsset: { select: { id: true, publicUrl: true } },
        previewAsset: { select: { id: true, publicUrl: true } },
        compatibleZones: { include: { printZone: true } },
        compatibleSizes: { include: { printSize: true } },
      },
    });

    return designs.map((d) => ({
      id: d.id,
      name: d.name,
      slug: d.slug,
      category: d.category,
      description: d.description,
      story: d.story,
      artworkUrl: d.previewAsset?.publicUrl ?? d.fileAsset?.publicUrl ?? null,
      compatibleZones: d.compatibleZones.map((cz) => cz.printZone),
      compatibleSizes: d.compatibleSizes.map((cs) => ({
        ...cs.printSize,
        width: Number(cs.printSize.width),
        height: Number(cs.printSize.height),
      })),
    }));
    };

    return this.cache
      ? this.cache.getOrSet(`designs:public:compatible:${productId}`, 60, compute)
      : compute();
  }

  async findAdminAll(query: DesignQueryDto) {
    const { page, limit, search, category, status } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.DesignWhereInput = {
      deletedAt: null,
      ...(category && category !== 'All categories' ? { category } : {}),
      ...(status ? { status } : {}),
      ...(search?.trim()
        ? {
            OR: [
              { name: { contains: search.trim(), mode: 'insensitive' } },
              { category: { contains: search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.design.findMany({
        where,
        skip,
        take: limit,
        orderBy: { updatedAt: 'desc' },
        include: {
          fileAsset: { select: { id: true, publicUrl: true, originalFilename: true } },
          previewAsset: { select: { id: true, publicUrl: true } },
          compatibleProducts: { include: { product: { select: { id: true, name: true } } } },
          compatibleZones: { include: { printZone: { select: { id: true, name: true } } } },
          compatibleSizes: { include: { printSize: { select: { id: true, name: true } } } },
        },
      }),
      this.prisma.design.count({ where }),
    ]);

    return {
      data: items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async findAdminById(id: string) {
    const design = await this.prisma.design.findFirst({
      where: { id, deletedAt: null },
      include: {
        fileAsset: true,
        previewAsset: true,
        compatibleProducts: { include: { product: { select: { id: true, name: true } } } },
        compatibleZones: { include: { printZone: true } },
        compatibleSizes: { include: { printSize: true } },
      },
    });
    if (!design) throw new NotFoundException('Design not found');
    return design;
  }

  async create(dto: CreateDesignDto, actorUserId: string) {
    const slug = slugify(dto.slug || dto.name);

    return this.prisma.$transaction(async (tx) => {
      const design = await tx.design.create({
        data: {
          name: dto.name.trim(),
          slug,
          description: dto.description?.trim() ?? null,
          story: dto.story?.trim() ?? null,
          category: dto.category.trim(),
          fileAssetId: dto.fileAssetId,
          previewAssetId: dto.previewAssetId ?? dto.fileAssetId,
          status: dto.status ?? DesignStatus.DRAFT,
          ...(dto.compatibleProductIds?.length
            ? {
                compatibleProducts: {
                  create: dto.compatibleProductIds.map((productId) => ({ productId })),
                },
              }
            : {}),
          ...(dto.compatibleZoneIds?.length
            ? {
                compatibleZones: {
                  create: dto.compatibleZoneIds.map((printZoneId) => ({ printZoneId })),
                },
              }
            : {}),
          ...(dto.compatibleSizeIds?.length
            ? {
                compatibleSizes: {
                  create: dto.compatibleSizeIds.map((printSizeId) => ({ printSizeId })),
                },
              }
            : {}),
        },
      });

      await this.auditLogs.record(
        {
          actorUserId,
          action: 'DESIGN_CREATED',
          entityType: 'Design',
          entityId: design.id,
          afterData: design,
        },
        tx,
      );

      this.cache?.invalidatePrefix('designs:');
      this.cache?.invalidatePrefix('products:');
      return design;
    });
  }

  async update(id: string, dto: UpdateDesignDto, actorUserId: string) {
    const existing = await this.prisma.design.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Design not found');

    return this.prisma.$transaction(async (tx) => {
      if (dto.compatibleProductIds !== undefined) {
        await tx.designProductCompatibility.deleteMany({ where: { designId: id } });
      }
      if (dto.compatibleZoneIds !== undefined) {
        await tx.designZoneCompatibility.deleteMany({ where: { designId: id } });
      }
      if (dto.compatibleSizeIds !== undefined) {
        await tx.designPrintSizeCompatibility.deleteMany({ where: { designId: id } });
      }

      const updated = await tx.design.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.slug !== undefined ? { slug: slugify(dto.slug) } : {}),
          ...(dto.description !== undefined ? { description: dto.description?.trim() ?? null } : {}),
          ...(dto.story !== undefined ? { story: dto.story?.trim() ?? null } : {}),
          ...(dto.category !== undefined ? { category: dto.category.trim() } : {}),
          ...(dto.fileAssetId !== undefined ? { fileAssetId: dto.fileAssetId } : {}),
          ...(dto.previewAssetId !== undefined ? { previewAssetId: dto.previewAssetId } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.compatibleProductIds?.length
            ? {
                compatibleProducts: {
                  create: dto.compatibleProductIds.map((productId) => ({ productId })),
                },
              }
            : {}),
          ...(dto.compatibleZoneIds?.length
            ? {
                compatibleZones: {
                  create: dto.compatibleZoneIds.map((printZoneId) => ({ printZoneId })),
                },
              }
            : {}),
          ...(dto.compatibleSizeIds?.length
            ? {
                compatibleSizes: {
                  create: dto.compatibleSizeIds.map((printSizeId) => ({ printSizeId })),
                },
              }
            : {}),
        },
      });

      await this.auditLogs.record(
        {
          actorUserId,
          action: 'DESIGN_UPDATED',
          entityType: 'Design',
          entityId: id,
          beforeData: existing,
          afterData: updated,
        },
        tx,
      );

      this.cache?.invalidatePrefix('designs:');
      this.cache?.invalidatePrefix('products:');
      return updated;
    });
  }

  async archive(id: string, actorUserId: string) {
    const existing = await this.prisma.design.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Design not found');

    return this.prisma.$transaction(async (tx) => {
      const archived = await tx.design.update({
        where: { id },
        data: {
          status: DesignStatus.ARCHIVED,
          deletedAt: new Date(),
        },
      });

      await this.auditLogs.record(
        {
          actorUserId,
          action: 'DESIGN_ARCHIVED',
          entityType: 'Design',
          entityId: id,
          beforeData: existing,
          afterData: archived,
        },
        tx,
      );

      this.cache?.invalidatePrefix('designs:');
      this.cache?.invalidatePrefix('products:');
      return { archived: true };
    });
  }
}
