import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  CartCustomizationType,
  MeasurementUnit,
  ProductStatus,
} from '../common/enums/domain.enums';
import { CustomizationValidationService } from '../customization/customization-validation.service';
import { PrismaService } from '../database/prisma.service';
import { PricingEngineService } from '../pricing/pricing-engine.service';
import { SettingsService } from '../settings/settings.service';
import { AddCartItemDto, CartPlacementInputDto, SyncCartDto } from './dto/cart.dto';

function placementSignature(
  placements: Array<{ designId: string; printZoneId: string; printSizeId: string }>,
): string {
  if (placements.length === 0) return 'NONE';
  return placements
    .map((p) => `${p.designId}:${p.printZoneId}:${p.printSizeId}`)
    .sort()
    .join('|');
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

@Injectable()
export class CartService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly customizationValidation: CustomizationValidationService,
    private readonly pricingEngine: PricingEngineService,
    private readonly settingsService: SettingsService,
  ) {}

  async getOrCreateCart(userId: string) {
    const existing = await this.prisma.cart.findUnique({ where: { userId } });
    if (existing) return existing;
    return this.prisma.cart.create({ data: { userId, currency: 'INR' } });
  }

  async getCart(userId: string) {
    const cart = await this.getOrCreateCart(userId);
    const [fullCart, publicSettings] = await Promise.all([
      this.prisma.cart.findUnique({
        where: { id: cart.id },
        include: {
          items: {
            orderBy: { createdAt: 'asc' },
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  skuPrefix: true,
                  status: true,
                  deletedAt: true,
                  images: {
                    orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
                    take: 1,
                    select: { fileAsset: { select: { publicUrl: true } } },
                  },
                },
              },
              variant: {
                include: {
                  attributeValues: {
                    include: {
                      attributeValue: {
                        include: {
                          attribute: { select: { name: true, slug: true } },
                        },
                      },
                    },
                  },
                },
              },
              placements: {
                orderBy: { layerOrder: 'asc' },
                include: {
                  design: {
                    select: {
                      id: true,
                      name: true,
                      slug: true,
                      fileAsset: { select: { publicUrl: true } },
                      previewAsset: { select: { publicUrl: true } },
                    },
                  },
                  printZone: { select: { id: true, name: true, slug: true, side: true } },
                  printSize: {
                    select: { id: true, name: true, slug: true, width: true, height: true, unit: true },
                  },
                  printProfile: { select: { id: true, name: true, printingMethod: true } },
                },
              },
            },
          },
        },
      }),
      this.settingsService.getPublicSettings(),
    ]);

    const rawItems = fullCart?.items ?? [];
    const warnings: string[] = [];
    let subtotal = 0;
    let totalDiscount = 0;
    let totalQuantity = 0;

    const items = await Promise.all(
      rawItems.map(async (item) => {
        const availableStock = Math.max(
          0,
          item.variant.stockQuantity - item.variant.reservedQuantity,
        );
        const productActive =
          item.product.status === ProductStatus.ACTIVE && item.product.deletedAt === null;
        const variantActive = item.variant.isActive;
        const isAvailable = productActive && variantActive && availableStock >= item.quantity;

        if (!productActive || !variantActive) {
          warnings.push(`"${item.product.name}" is currently unavailable.`);
        } else if (availableStock < item.quantity) {
          warnings.push(
            `"${item.product.name}" (${item.variant.sku}) only has ${availableStock} in stock.`,
          );
        }

        let unitPrice = Number(item.unitPriceSnapshot);
        let lineTotal = roundMoney(unitPrice * item.quantity);
        let breakdown = item.priceBreakdownSnapshot;
        let itemDiscount = 0;

        if (productActive && variantActive) {
          try {
            const calc = await this.pricingEngine.calculateItemPrice({
              productId: item.productId,
              variantId: item.variantId,
              quantity: item.quantity,
              placements: item.placements.map((p) => ({
                designId: p.designId,
                printZoneId: p.printZoneId,
                printSizeId: p.printSizeId,
                printProfileId: p.printProfileId ?? undefined,
              })),
            });
            unitPrice = calc.unitPrice;
            lineTotal = calc.lineTotal;
            itemDiscount = calc.discountTotal;
            breakdown = calc.breakdownLines as unknown as Prisma.JsonValue;
          } catch {
            // Keep snapshot if catalog rules temporarily fail evaluation
          }
        }

        if (isAvailable) {
          subtotal = roundMoney(subtotal + lineTotal);
          totalDiscount = roundMoney(totalDiscount + itemDiscount);
          totalQuantity += item.quantity;
        } else {
          subtotal = roundMoney(subtotal + lineTotal);
          totalDiscount = roundMoney(totalDiscount + itemDiscount);
          totalQuantity += item.quantity;
        }

        return {
          id: item.id,
          productId: item.productId,
          variantId: item.variantId,
          productName: item.product.name,
          productSlug: item.product.slug,
          sku: item.variant.sku,
          primaryImage: item.product.images[0]?.fileAsset?.publicUrl ?? null,
          selectedAttributes: item.variant.attributeValues.map((av) => ({
            attribute: av.attributeValue.attribute.name,
            slug: av.attributeValue.attribute.slug,
            value: av.attributeValue.value,
          })),
          quantity: item.quantity,
          availableStock,
          isAvailable,
          isCustomized: item.isCustomized,
          customizationType: item.customizationType,
          unitPrice,
          lineTotal,
          breakdown,
          placements: item.placements.map((p) => ({
            id: p.id,
            designId: p.designId,
            designName: p.design.name,
            designSlug: p.design.slug,
            designArtworkUrl: p.design.previewAsset?.publicUrl ?? p.design.fileAsset?.publicUrl ?? null,
            printZoneId: p.printZoneId,
            printZoneName: p.printZone.name,
            printSizeId: p.printSizeId,
            printSizeName: p.printSize.name,
            printProfileId: p.printProfileId,
            posX: Number(p.posX),
            posY: Number(p.posY),
            width: Number(p.width),
            height: Number(p.height),
            rotation: Number(p.rotation),
            scale: Number(p.scale),
          })),
        };
      }),
    );

    const shippingThreshold = publicSettings.shipping.freeShippingThreshold;
    const baseShipping = publicSettings.shipping.defaultShippingCharge;
    const shippingCharge =
      items.length === 0 ? 0 : subtotal >= shippingThreshold ? 0 : baseShipping;
    const total = roundMoney(subtotal + shippingCharge);

    return {
      id: cart.id,
      currency: publicSettings.currency,
      items,
      itemCount: totalQuantity,
      subtotal,
      discountTotal: totalDiscount,
      shippingCharge,
      freeShippingThreshold: shippingThreshold,
      total,
      warnings,
      hasUnavailableItems: items.some((i) => !i.isAvailable),
    };
  }

  async addItem(userId: string, dto: AddCartItemDto) {
    const placements = dto.placements ?? [];
    const variant = await this.prisma.productVariant.findFirst({
      where: {
        id: dto.variantId,
        productId: dto.productId,
        isActive: true,
        product: { status: ProductStatus.ACTIVE, deletedAt: null },
      },
      select: {
        id: true,
        sku: true,
        stockQuantity: true,
        reservedQuantity: true,
      },
    });

    if (!variant) {
      throw new NotFoundException('Active product variant not found');
    }

    const availableStock = Math.max(0, variant.stockQuantity - variant.reservedQuantity);
    if (dto.quantity > availableStock) {
      throw new BadRequestException(
        availableStock === 0
          ? 'This product variant is currently out of stock'
          : `Only ${availableStock} units available in stock`,
      );
    }

    const validation = await this.customizationValidation.validateProductCustomization({
      productId: dto.productId,
      variantId: dto.variantId,
      mode: 'PREDEFINED_DESIGN',
      placements,
    });

    const isCustomized = placements.length > 0;
    const customizationType = isCustomized
      ? CartCustomizationType.PREDEFINED_DESIGN
      : CartCustomizationType.NONE;
    const incomingSig = placementSignature(placements);

    const cart = await this.getOrCreateCart(userId);
    const existingItems = await this.prisma.cartItem.findMany({
      where: {
        cartId: cart.id,
        productId: dto.productId,
        variantId: dto.variantId,
        customizationType,
      },
      include: { placements: true },
    });

    const matchedExisting = existingItems.find(
      (item) => placementSignature(item.placements) === incomingSig,
    );

    const newQuantity = (matchedExisting?.quantity ?? 0) + dto.quantity;
    if (newQuantity > availableStock) {
      throw new BadRequestException(
        `Only ${availableStock} units available (${matchedExisting?.quantity ?? 0} already in cart)`,
      );
    }

    const pricing = await this.pricingEngine.calculateItemPrice({
      productId: dto.productId,
      variantId: dto.variantId,
      quantity: newQuantity,
      placements: placements.map((p) => ({
        designId: p.designId,
        printZoneId: p.printZoneId,
        printSizeId: p.printSizeId,
        printProfileId: p.printProfileId,
      })),
    });

    await this.prisma.$transaction(async (tx) => {
      if (matchedExisting) {
        await tx.cartItem.update({
          where: { id: matchedExisting.id },
          data: {
            quantity: newQuantity,
            unitPriceSnapshot: pricing.unitPrice,
            priceBreakdownSnapshot: pricing.breakdownLines as unknown as Prisma.InputJsonValue,
          },
        });
      } else {
        const created = await tx.cartItem.create({
          data: {
            cartId: cart.id,
            productId: dto.productId,
            variantId: dto.variantId,
            quantity: newQuantity,
            isCustomized,
            customizationType,
            unitPriceSnapshot: pricing.unitPrice,
            priceBreakdownSnapshot: pricing.breakdownLines as unknown as Prisma.InputJsonValue,
          },
        });

        if (placements.length > 0) {
          await tx.cartItemDesignPlacement.createMany({
            data: validation.validatedPlacements.map((vp, idx) => {
              const raw: CartPlacementInputDto = placements[idx];
              return {
                cartItemId: created.id,
                designId: raw.designId,
                printZoneId: raw.printZoneId,
                printSizeId: raw.printSizeId,
                printProfileId: raw.printProfileId ?? vp.printProfile?.id ?? null,
                posX: vp.posX,
                posY: vp.posY,
                width: vp.width,
                height: vp.height,
                rotation: vp.rotation,
                scale: vp.scale,
                layerOrder: idx,
                unit: MeasurementUnit.PERCENT,
              };
            }),
          });
        }
      }
    });

    return this.getCart(userId);
  }

  async updateItemQuantity(userId: string, itemId: string, quantity: number) {
    const item = await this.prisma.cartItem.findFirst({
      where: { id: itemId, cart: { userId } },
      include: {
        variant: { select: { id: true, isActive: true, stockQuantity: true, reservedQuantity: true } },
        placements: true,
      },
    });

    if (!item) {
      throw new NotFoundException('Cart item not found');
    }

    const availableStock = Math.max(0, item.variant.stockQuantity - item.variant.reservedQuantity);
    if (!item.variant.isActive || quantity > availableStock) {
      throw new BadRequestException(
        availableStock === 0
          ? 'This product variant is currently out of stock'
          : `Only ${availableStock} units available in stock`,
      );
    }

    const pricing = await this.pricingEngine.calculateItemPrice({
      productId: item.productId,
      variantId: item.variantId,
      quantity,
      placements: item.placements.map((p) => ({
        designId: p.designId,
        printZoneId: p.printZoneId,
        printSizeId: p.printSizeId,
        printProfileId: p.printProfileId ?? undefined,
      })),
    });

    await this.prisma.cartItem.update({
      where: { id: item.id },
      data: {
        quantity,
        unitPriceSnapshot: pricing.unitPrice,
        priceBreakdownSnapshot: pricing.breakdownLines as unknown as Prisma.InputJsonValue,
      },
    });

    return this.getCart(userId);
  }

  async removeItem(userId: string, itemId: string) {
    const item = await this.prisma.cartItem.findFirst({
      where: { id: itemId, cart: { userId } },
      select: { id: true },
    });

    if (!item) {
      throw new NotFoundException('Cart item not found');
    }

    await this.prisma.cartItem.delete({ where: { id: item.id } });
    return this.getCart(userId);
  }

  async syncGuestItems(userId: string, dto: SyncCartDto) {
    const skippedItems: Array<{ productId: string; variantId: string; reason: string }> = [];

    for (const item of dto.items) {
      try {
        await this.addItem(userId, item);
      } catch (err) {
        skippedItems.push({
          productId: item.productId,
          variantId: item.variantId,
          reason: err instanceof Error ? err.message : 'Item could not be merged',
        });
      }
    }

    const cart = await this.getCart(userId);
    return {
      ...cart,
      skippedItems,
    };
  }
}
