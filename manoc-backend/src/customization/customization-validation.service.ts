import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  DesignStatus,
  MeasurementUnit,
  ProductStatus,
} from '../common/enums/domain.enums';
import { PrismaService } from '../database/prisma.service';

export interface PlacementValidationInput {
  designId?: string;
  printZoneId: string;
  printSizeId: string;
  printProfileId?: string;
  posX?: number;
  posY?: number;
  width?: number;
  height?: number;
  rotation?: number;
  scale?: number;
}

export interface ValidateCustomizationParams {
  productId: string;
  variantId?: string;
  mode: 'PREDEFINED_DESIGN' | 'CUSTOMER_UPLOAD';
  placements: PlacementValidationInput[];
}

function toMillimeters(value: number, unit: string): number {
  if (unit === MeasurementUnit.CM) return value * 10;
  return value;
}

@Injectable()
export class CustomizationValidationService {
  constructor(private readonly prisma: PrismaService) {}

  async validateProductCustomization(params: ValidateCustomizationParams) {
    const product = await this.prisma.product.findFirst({
      where: {
        id: params.productId,
        status: ProductStatus.ACTIVE,
        deletedAt: null,
        category: { isActive: true },
      },
      include: {
        customizationConfig: true,
        printZones: {
          where: { isEnabled: true },
          include: { printZone: true, printProfile: true },
        },
        printSizes: {
          where: { isEnabled: true, printSize: { isActive: true } },
          include: { printSize: true },
        },
      },
    });

    if (!product) {
      throw new NotFoundException('Active product not found');
    }

    if (params.variantId) {
      const variant = await this.prisma.productVariant.findFirst({
        where: { id: params.variantId, productId: product.id, isActive: true },
        select: { id: true },
      });
      if (!variant) {
        throw new BadRequestException('Selected product variant is unavailable');
      }
    }

    if (params.placements.length === 0) {
      return { product, validatedPlacements: [] };
    }

    const cfg = product.customizationConfig;
    if (!product.isCustomizable || !cfg || !cfg.isEnabled) {
      throw new BadRequestException('Customization is disabled for this product');
    }

    if (params.mode === 'PREDEFINED_DESIGN' && (!product.allowPredefinedDesigns || !cfg.allowPredefinedDesigns)) {
      throw new BadRequestException('Predefined designs are not enabled for this product');
    }

    if (params.mode === 'CUSTOMER_UPLOAD' && (!product.allowCustomerUploads || !cfg.allowCustomerUploads)) {
      throw new BadRequestException('Customer artwork uploads are not enabled for this product');
    }

    if (params.placements.length > cfg.maxDesignsPerProduct) {
      throw new BadRequestException(
        `Maximum ${cfg.maxDesignsPerProduct} design placements allowed for this product`,
      );
    }

    const validatedPlacements = [];

    for (const placement of params.placements) {
      const zoneCfg = product.printZones.find((pz) => pz.printZoneId === placement.printZoneId);
      if (!zoneCfg) {
        throw new BadRequestException('Selected print zone is not enabled for this product');
      }

      const sizeCfg = product.printSizes.find(
        (ps) =>
          ps.printSizeId === placement.printSizeId &&
          (ps.printZoneId === null || ps.printZoneId === placement.printZoneId),
      );
      if (!sizeCfg) {
        throw new BadRequestException('Selected print size is not enabled for this product/zone');
      }

      // Check physical print dimensions against printable area
      const maxWidthMm = toMillimeters(Number(zoneCfg.printableWidth), zoneCfg.unit);
      const maxHeightMm = toMillimeters(Number(zoneCfg.printableHeight), zoneCfg.unit);
      const reqWidthMm = toMillimeters(Number(sizeCfg.printSize.width), sizeCfg.printSize.unit);
      const reqHeightMm = toMillimeters(Number(sizeCfg.printSize.height), sizeCfg.printSize.unit);

      if (reqWidthMm > maxWidthMm + 0.01 || reqHeightMm > maxHeightMm + 0.01) {
        throw new BadRequestException(
          `Print size "${sizeCfg.printSize.name}" exceeds printable bounds of "${zoneCfg.printZone.name}"`,
        );
      }

      // Validate normalized coordinates if provided
      const posX = placement.posX ?? 50;
      const posY = placement.posY ?? 50;
      const width = placement.width ?? 100;
      const height = placement.height ?? 100;
      const scale = placement.scale ?? 1;
      const rotation = placement.rotation ?? 0;

      if (posX < 0 || posX > 100 || posY < 0 || posY > 100) {
        throw new BadRequestException('Placement position must stay within 0–100% of the print zone');
      }
      if (width <= 0 || width > 100 || height <= 0 || height > 100) {
        throw new BadRequestException('Placement dimensions must be between 1–100% of the print zone');
      }
      if (scale < 0.1 || scale > 3) {
        throw new BadRequestException('Placement scale must be between 0.1 and 3.0');
      }
      if (rotation < -360 || rotation > 360) {
        throw new BadRequestException('Placement rotation must be between -360 and 360 degrees');
      }

      let design: { id: string; name: string } | null = null;
      if (params.mode === 'PREDEFINED_DESIGN') {
        if (!placement.designId) {
          throw new BadRequestException('designId is required for predefined design placements');
        }
        const foundDesign = await this.prisma.design.findFirst({
          where: {
            id: placement.designId,
            status: DesignStatus.ACTIVE,
            deletedAt: null,
            compatibleProducts: { some: { productId: product.id } },
            compatibleZones: { some: { printZoneId: placement.printZoneId } },
            compatibleSizes: { some: { printSizeId: placement.printSizeId } },
          },
          select: { id: true, name: true },
        });
        if (!foundDesign) {
          throw new BadRequestException(
            'Selected design is inactive or incompatible with this product, print zone, or print size',
          );
        }
        design = foundDesign;
      }

      validatedPlacements.push({
        design,
        printZone: zoneCfg.printZone,
        printSize: sizeCfg.printSize,
        printProfile: zoneCfg.printProfile ?? null,
        posX,
        posY,
        width,
        height,
        rotation,
        scale,
      });
    }

    return { product, validatedPlacements };
  }
}
