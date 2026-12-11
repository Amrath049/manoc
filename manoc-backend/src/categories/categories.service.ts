import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { FileVisibility, ProductStatus, UploadStatus } from '../common/enums/domain.enums';
import { CatalogCacheService } from '../common/services/catalog-cache.service';
import { slugify } from '../common/utils/slug.util';
import { PrismaService } from '../database/prisma.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';

@Injectable()
export class CategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    @Optional() private readonly cache?: CatalogCacheService,
  ) {}

  async findPublicAll() {
    const compute = () =>
      this.prisma.category.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          parentId: true,
          sortOrder: true,
          imageAsset: {
            select: { id: true, publicUrl: true },
          },
          _count: {
            select: {
              products: {
                where: { status: ProductStatus.ACTIVE, deletedAt: null },
              },
            },
          },
        },
      });

    return this.cache ? this.cache.getOrSet('categories:public:all', 60, compute) : compute();
  }

  async findPublicBySlug(slug: string) {
    const category = await this.prisma.category.findFirst({
      where: { slug, isActive: true },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        parentId: true,
        sortOrder: true,
        imageAsset: {
          select: { id: true, publicUrl: true },
        },
        children: {
          where: { isActive: true },
          select: { id: true, name: true, slug: true },
        },
      },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }
    return category;
  }

  async findAdminAll() {
    return this.prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        imageAsset: { select: { id: true, publicUrl: true } },
        parent: { select: { id: true, name: true } },
        _count: {
          select: {
            products: { where: { deletedAt: null } },
          },
        },
      },
    });
  }

  private async validateCategoryImage(imageAssetId?: string | null) {
    if (!imageAssetId) return;
    const asset = await this.prisma.fileAsset.findUnique({ where: { id: imageAssetId } });
    if (!asset || asset.uploadStatus !== UploadStatus.UPLOADED) {
      throw new BadRequestException('Category image asset must be uploaded and confirmed first');
    }
    if (asset.visibility !== FileVisibility.PUBLIC) {
      throw new BadRequestException('Category image asset must be public');
    }
  }

  async create(dto: CreateCategoryDto, actorUserId: string) {
    const slug = slugify(dto.slug || dto.name);
    if (dto.parentId) {
      const parent = await this.prisma.category.findUnique({ where: { id: dto.parentId } });
      if (!parent) throw new BadRequestException('Parent category does not exist');
    }
    await this.validateCategoryImage(dto.imageAssetId);

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.category.create({
        data: {
          name: dto.name.trim(),
          slug,
          description: dto.description?.trim() ?? null,
          imageAssetId: dto.imageAssetId ?? null,
          parentId: dto.parentId ?? null,
          isActive: dto.isActive ?? true,
          sortOrder: dto.sortOrder ?? 0,
        },
        include: {
          imageAsset: { select: { id: true, publicUrl: true } },
        },
      });

      await this.auditLogs.record(
        {
          actorUserId,
          action: 'CATEGORY_CREATED',
          entityType: 'Category',
          entityId: created.id,
          afterData: created,
        },
        tx,
      );

      this.cache?.invalidatePrefix('categories:');
      this.cache?.invalidatePrefix('products:');
      return created;
    });
  }

  async update(id: string, dto: UpdateCategoryDto, actorUserId: string) {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Category not found');
    if (dto.parentId === id) {
      throw new BadRequestException('A category cannot be its own parent');
    }
    if (dto.imageAssetId !== undefined) {
      await this.validateCategoryImage(dto.imageAssetId);
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.category.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.slug !== undefined ? { slug: slugify(dto.slug) } : {}),
          ...(dto.description !== undefined ? { description: dto.description?.trim() ?? null } : {}),
          ...(dto.imageAssetId !== undefined ? { imageAssetId: dto.imageAssetId } : {}),
          ...(dto.parentId !== undefined ? { parentId: dto.parentId } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
          ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
        },
        include: {
          imageAsset: { select: { id: true, publicUrl: true } },
        },
      });

      await this.auditLogs.record(
        {
          actorUserId,
          action: 'CATEGORY_UPDATED',
          entityType: 'Category',
          entityId: id,
          beforeData: existing,
          afterData: updated,
        },
        tx,
      );

      this.cache?.invalidatePrefix('categories:');
      this.cache?.invalidatePrefix('products:');
      return updated;
    });
  }

  async remove(id: string, actorUserId: string) {
    const existing = await this.prisma.category.findUnique({
      where: { id },
      include: { _count: { select: { products: { where: { deletedAt: null } } } } },
    });
    if (!existing) throw new NotFoundException('Category not found');
    if (existing._count.products > 0) {
      throw new BadRequestException(
        'Cannot delete a category that still has active or draft products. Deactivate it instead.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.category.delete({ where: { id } });
      await this.auditLogs.record(
        {
          actorUserId,
          action: 'CATEGORY_DELETED',
          entityType: 'Category',
          entityId: id,
          beforeData: existing,
        },
        tx,
      );
      this.cache?.invalidatePrefix('categories:');
      this.cache?.invalidatePrefix('products:');
      return { deleted: true };
    });
  }
}
