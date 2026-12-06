import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { MeasurementUnit, ProductStatus } from '../common/enums/domain.enums';
import { PrismaService } from '../database/prisma.service';
import { UpsertProductCustomizationDto } from './dto/customization.dto';

@Injectable()
export class CustomizationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async getPublicConfig(productId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, status: ProductStatus.ACTIVE, deletedAt: null },
      select: {
        id: true,
        name: true,
        isCustomizable: true,
        allowPredefinedDesigns: true,
        allowCustomerUploads: true,
        customizationConfig: {
          include: {
            defaultPrintProfile: true,
          },
        },
        printZones: {
          where: { isEnabled: true },
          include: {
            printZone: true,
            printProfile: true,
          },
        },
        printSizes: {
          where: { isEnabled: true, printSize: { isActive: true } },
          include: {
            printSize: true,
            printZone: true,
          },
        },
      },
    });

    if (!product) throw new NotFoundException('Product not found');

    return {
      productId: product.id,
      isCustomizable: product.isCustomizable && (product.customizationConfig?.isEnabled ?? false),
      allowPredefinedDesigns:
        product.allowPredefinedDesigns &&
        (product.customizationConfig?.allowPredefinedDesigns ?? false),
      allowCustomerUploads:
        product.allowCustomerUploads &&
        (product.customizationConfig?.allowCustomerUploads ?? false),
      maxDesignsPerProduct: product.customizationConfig?.maxDesignsPerProduct ?? 1,
      defaultPrintProfile: product.customizationConfig?.defaultPrintProfile ?? null,
      printZones: product.printZones.map((pz) => ({
        id: pz.id,
        printZoneId: pz.printZoneId,
        name: pz.printZone.name,
        slug: pz.printZone.slug,
        side: pz.printZone.side,
        printableWidth: Number(pz.printableWidth),
        printableHeight: Number(pz.printableHeight),
        unit: pz.unit,
        coordinateConfig: pz.coordinateConfig,
        printProfile: pz.printProfile,
      })),
      printSizes: product.printSizes.map((ps) => ({
        id: ps.id,
        printSizeId: ps.printSizeId,
        printZoneId: ps.printZoneId,
        name: ps.printSize.name,
        slug: ps.printSize.slug,
        width: Number(ps.printSize.width),
        height: Number(ps.printSize.height),
        unit: ps.printSize.unit,
      })),
    };
  }

  async getPublicZones(productId: string) {
    const config = await this.getPublicConfig(productId);
    return config.printZones;
  }

  async getPublicSizes(productId: string) {
    const config = await this.getPublicConfig(productId);
    return config.printSizes;
  }

  async findAdminAll() {
    return this.prisma.productCustomizationConfig.findMany({
      include: {
        product: {
          select: { id: true, name: true, slug: true, status: true },
        },
        defaultPrintProfile: true,
      },
      orderBy: { product: { name: 'asc' } },
    });
  }

  async upsertProductConfig(
    productId: string,
    dto: UpsertProductCustomizationDto,
    actorUserId: string,
  ) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
      include: {
        customizationConfig: true,
        printZones: true,
        printSizes: true,
      },
    });
    if (!product) throw new NotFoundException('Product not found');

    return this.prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id: productId },
        data: {
          isCustomizable: dto.isEnabled,
          allowPredefinedDesigns: dto.isEnabled && dto.allowPredefinedDesigns,
          allowCustomerUploads: dto.isEnabled && dto.allowCustomerUploads,
        },
      });

      const config = await tx.productCustomizationConfig.upsert({
        where: { productId },
        update: {
          isEnabled: dto.isEnabled,
          allowPredefinedDesigns: dto.allowPredefinedDesigns,
          allowCustomerUploads: dto.allowCustomerUploads,
          maxDesignsPerProduct: dto.maxDesignsPerProduct,
          defaultPrintProfileId: dto.defaultPrintProfileId ?? null,
        },
        create: {
          productId,
          isEnabled: dto.isEnabled,
          allowPredefinedDesigns: dto.allowPredefinedDesigns,
          allowCustomerUploads: dto.allowCustomerUploads,
          maxDesignsPerProduct: dto.maxDesignsPerProduct,
          defaultPrintProfileId: dto.defaultPrintProfileId ?? null,
        },
      });

      if (dto.printZones !== undefined) {
        await tx.productPrintZone.deleteMany({ where: { productId } });
        if (dto.printZones.length > 0) {
          await tx.productPrintZone.createMany({
            data: dto.printZones.map((pz) => ({
              productId,
              printZoneId: pz.printZoneId,
              printProfileId: pz.printProfileId ?? null,
              isEnabled: pz.isEnabled,
              printableWidth: pz.printableWidth,
              printableHeight: pz.printableHeight,
              unit: pz.unit ?? MeasurementUnit.MM,
              coordinateConfig: (pz.coordinateConfig ?? {
                previewXPercent: 50,
                previewYPercent: 50,
              }) as Prisma.InputJsonValue,
            })),
          });
        }
      }

      if (dto.printSizes !== undefined) {
        await tx.productPrintSize.deleteMany({ where: { productId } });
        if (dto.printSizes.length > 0) {
          await tx.productPrintSize.createMany({
            data: dto.printSizes.map((ps) => ({
              productId,
              printZoneId: ps.printZoneId ?? null,
              printSizeId: ps.printSizeId,
              isEnabled: ps.isEnabled,
            })),
          });
        }
      }

      if (dto.compatibleDesignIds !== undefined) {
        await tx.designProductCompatibility.deleteMany({ where: { productId } });
        if (dto.compatibleDesignIds.length > 0) {
          await tx.designProductCompatibility.createMany({
            data: dto.compatibleDesignIds.map((designId) => ({
              productId,
              designId,
            })),
          });
        }
      }

      await this.auditLogs.record(
        {
          actorUserId,
          action: 'PRODUCT_CUSTOMIZATION_UPDATED',
          entityType: 'ProductCustomizationConfig',
          entityId: config.id,
          beforeData: product.customizationConfig,
          afterData: dto,
        },
        tx,
      );

      return tx.product.findUnique({
        where: { id: productId },
        include: {
          customizationConfig: { include: { defaultPrintProfile: true } },
          printZones: { include: { printZone: true, printProfile: true } },
          printSizes: { include: { printSize: true, printZone: true } },
          compatibleDesigns: { include: { design: true } },
        },
      });
    });
  }
}
