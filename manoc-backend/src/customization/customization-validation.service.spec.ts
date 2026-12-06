import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { MeasurementUnit, ProductStatus } from '../common/enums/domain.enums';
import { PrismaService } from '../database/prisma.service';
import { CustomizationValidationService } from './customization-validation.service';

describe('CustomizationValidationService', () => {
  let service: CustomizationValidationService;
  let prisma: {
    product: { findFirst: jest.Mock };
    productVariant: { findFirst: jest.Mock };
    design: { findFirst: jest.Mock };
  };

  const baseProduct = {
    id: 'prod-1',
    name: 'Classic Cotton T-Shirt',
    status: ProductStatus.ACTIVE,
    isCustomizable: true,
    allowPredefinedDesigns: true,
    allowCustomerUploads: true,
    customizationConfig: {
      isEnabled: true,
      allowPredefinedDesigns: true,
      allowCustomerUploads: true,
      maxDesignsPerProduct: 2,
    },
    printZones: [
      {
        printZoneId: 'zone-front',
        printableWidth: 300,
        printableHeight: 380,
        unit: MeasurementUnit.MM,
        printZone: { id: 'zone-front', name: 'Front Center', code: 'FRONT' },
        printProfile: { id: 'prof-1', name: 'Standard DTF' },
      },
    ],
    printSizes: [
      {
        printSizeId: 'size-med',
        printZoneId: null,
        printSize: { id: 'size-med', name: 'Medium Print', width: 200, height: 260, unit: MeasurementUnit.MM },
      },
      {
        printSizeId: 'size-xl',
        printZoneId: null,
        printSize: { id: 'size-xl', name: 'Oversized 40cm', width: 40, height: 50, unit: MeasurementUnit.CM },
      },
    ],
  };

  beforeEach(async () => {
    prisma = {
      product: { findFirst: jest.fn().mockResolvedValue(baseProduct) },
      productVariant: { findFirst: jest.fn().mockResolvedValue({ id: 'var-1' }) },
      design: { findFirst: jest.fn().mockResolvedValue({ id: 'design-1', name: 'Field Notes' }) },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomizationValidationService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(CustomizationValidationService);
  });

  it('validates a compatible predefined design placement inside print zone bounds', async () => {
    const res = await service.validateProductCustomization({
      productId: 'prod-1',
      variantId: 'var-1',
      mode: 'PREDEFINED_DESIGN',
      placements: [
        {
          designId: 'design-1',
          printZoneId: 'zone-front',
          printSizeId: 'size-med',
          posX: 50,
          posY: 42,
          width: 60,
          height: 65,
          scale: 1,
          rotation: 0,
        },
      ],
    });

    expect(res.validatedPlacements).toHaveLength(1);
    expect(res.validatedPlacements[0].design).toEqual({ id: 'design-1', name: 'Field Notes' });
  });

  it('throws NotFoundException when product is missing or inactive', async () => {
    prisma.product.findFirst.mockResolvedValue(null);

    await expect(
      service.validateProductCustomization({
        productId: 'prod-missing',
        mode: 'PREDEFINED_DESIGN',
        placements: [],
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects when customization is disabled on product', async () => {
    prisma.product.findFirst.mockResolvedValue({
      ...baseProduct,
      isCustomizable: false,
    });

    await expect(
      service.validateProductCustomization({
        productId: 'prod-1',
        mode: 'PREDEFINED_DESIGN',
        placements: [
          { designId: 'design-1', printZoneId: 'zone-front', printSizeId: 'size-med' },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects exceeding maxDesignsPerProduct', async () => {
    await expect(
      service.validateProductCustomization({
        productId: 'prod-1',
        mode: 'CUSTOMER_UPLOAD',
        placements: [
          { printZoneId: 'zone-front', printSizeId: 'size-med' },
          { printZoneId: 'zone-front', printSizeId: 'size-med' },
          { printZoneId: 'zone-front', printSizeId: 'size-med' },
        ],
      }),
    ).rejects.toThrow('Maximum 2 design placements allowed for this product');
  });

  it('rejects non-enabled print zones', async () => {
    await expect(
      service.validateProductCustomization({
        productId: 'prod-1',
        mode: 'CUSTOMER_UPLOAD',
        placements: [{ printZoneId: 'zone-sleeve', printSizeId: 'size-med' }],
      }),
    ).rejects.toThrow('Selected print zone is not enabled for this product');
  });

  it('rejects print size whose physical CM dimensions exceed MM zone bounds', async () => {
    await expect(
      service.validateProductCustomization({
        productId: 'prod-1',
        mode: 'CUSTOMER_UPLOAD',
        placements: [{ printZoneId: 'zone-front', printSizeId: 'size-xl' }],
      }),
    ).rejects.toThrow('exceeds printable bounds');
  });

  it('rejects out-of-range normalized placement coordinates', async () => {
    await expect(
      service.validateProductCustomization({
        productId: 'prod-1',
        mode: 'CUSTOMER_UPLOAD',
        placements: [
          { printZoneId: 'zone-front', printSizeId: 'size-med', posX: 110 },
        ],
      }),
    ).rejects.toThrow('Placement position must stay within 0–100% of the print zone');
  });

  it('rejects inactive or incompatible predefined design', async () => {
    prisma.design.findFirst.mockResolvedValue(null);

    await expect(
      service.validateProductCustomization({
        productId: 'prod-1',
        mode: 'PREDEFINED_DESIGN',
        placements: [
          { designId: 'design-bad', printZoneId: 'zone-front', printSizeId: 'size-med' },
        ],
      }),
    ).rejects.toThrow('Selected design is inactive or incompatible');
  });
});
