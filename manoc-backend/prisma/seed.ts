import { PrismaClient } from '@prisma/client';
import {
  AdjustmentType,
  AdminSubRole,
  AttributeDisplayType,
  DesignStatus,
  FileCategory,
  FileVisibility,
  MeasurementUnit,
  PricingConditionType,
  PricingScope,
  PrintingMethod,
  PrintSide,
  ProductStatus,
  UploadStatus,
  UserRole,
} from '../src/common/enums/domain.enums';
import { hashPassword } from '../src/common/utils/hash.util';

const prisma = new PrismaClient();

async function ensurePublicImageAsset(
  ownerId: string,
  objectKey: string,
  filename: string,
  mimeType: string,
  publicUrl: string,
  category: string,
) {
  const existing = await prisma.fileAsset.findUnique({ where: { objectKey } });
  if (existing) {
    if (existing.publicUrl !== publicUrl) {
      return prisma.fileAsset.update({
        where: { id: existing.id },
        data: { publicUrl },
      });
    }
    return existing;
  }

  return prisma.fileAsset.create({
    data: {
      ownerId,
      bucket: 'manoc-assets',
      objectKey,
      originalFilename: filename,
      mimeType,
      size: 4096,
      category,
      visibility: FileVisibility.PUBLIC,
      uploadStatus: UploadStatus.UPLOADED,
      publicUrl,
    },
  });
}

async function main() {
  const adminPasswordHash = await hashPassword(process.env.SEED_ADMIN_PASSWORD ?? 'Admin@Manoc2026');
  const customerPasswordHash = await hashPassword(
    process.env.SEED_CUSTOMER_PASSWORD ?? 'Customer@Manoc2026',
  );

  // 1. Users
  const admin = await prisma.user.upsert({
    where: { email: 'admin@manoc.in' },
    update: {},
    create: {
      name: 'Ashwin Shetty',
      email: 'admin@manoc.in',
      phone: '9876543210',
      passwordHash: adminPasswordHash,
      role: UserRole.ADMIN,
      adminSubRole: AdminSubRole.OWNER,
      isActive: true,
    },
  });

  const customer = await prisma.user.upsert({
    where: { email: 'aarav@example.com' },
    update: {},
    create: {
      name: 'Aarav Mehta',
      email: 'aarav@example.com',
      phone: '9876543211',
      passwordHash: customerPasswordHash,
      role: UserRole.CUSTOMER,
      isActive: true,
    },
  });

  // 2. System Settings
  const settingsData: Array<{ key: string; value: object; description: string }> = [
    {
      key: 'business_profile',
      value: {
        brandName: 'MANOC',
        legalName: 'MANOC Custom Apparel',
        gstin: '',
        businessType: 'Customized apparel and merchandise',
        address: 'Brahmavara, Udupi, Karnataka, India',
      },
      description: 'Business identity for invoices, orders, and quotations',
    },
    {
      key: 'contact_details',
      value: {
        phone: '+91 98765 43210',
        whatsapp: '+91 98765 43210',
        supportEmail: 'support@manoc.in',
        orderEmail: 'orders@manoc.in',
        businessHours: 'Mon–Sat, 9:30 AM–7:00 PM',
      },
      description: 'Public customer support and contact information',
    },
    {
      key: 'shipping',
      value: {
        currency: 'INR',
        defaultShippingCharge: 80,
        freeShippingThreshold: 2000,
        dispatchTime: '3–5 business days',
        serviceableRegions: 'India',
      },
      description: 'Default shipping charges and free shipping threshold',
    },
    {
      key: 'cod',
      value: {
        enabled: true,
        requireOrderConfirmation: true,
        maxOrderValue: 10000,
        codFee: 0,
      },
      description: 'Cash on Delivery configuration',
    },
    {
      key: 'general',
      value: {
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        orderPrefix: 'MN-',
        enquiryPrefix: 'ENQ-',
        quotationValidityDays: 7,
      },
      description: 'General regional and numbering settings',
    },
  ];

  for (const setting of settingsData) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: {
        key: setting.key,
        value: setting.value,
        description: setting.description,
        updatedByUserId: admin.id,
      },
    });
  }

  // 3. Categories
  const categorySpecs = [
    { name: 'T-Shirts', slug: 't-shirts', sortOrder: 1, description: 'Everyday unisex and oversized cotton tees.' },
    { name: 'Pants', slug: 'pants', sortOrder: 2, description: 'Relaxed straight-leg and everyday trousers.' },
    { name: 'Mouse Pads', slug: 'mouse-pads', sortOrder: 3, description: 'Smooth fabric desk mats and mouse pads.' },
    { name: 'Mugs', slug: 'mugs', sortOrder: 4, description: 'Ceramic and stoneware mugs for your daily ritual.' },
  ];

  const categories: Record<string, string> = {};
  for (const cat of categorySpecs) {
    const created = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        sortOrder: cat.sortOrder,
        isActive: true,
      },
    });
    categories[cat.slug] = created.id;
  }

  // 4. Print Profiles, Print Zones, Print Sizes
  const dtfStandard = await prisma.printProfile.upsert({
    where: { slug: 'dtf-cotton-standard' },
    update: {},
    create: {
      name: 'DTF — Cotton Standard',
      slug: 'dtf-cotton-standard',
      printingMethod: PrintingMethod.DTF,
      description: 'Direct-to-Film transfer suitable for 180–280 GSM cotton apparel.',
      isActive: true,
    },
  });

  const dtfMerch = await prisma.printProfile.upsert({
    where: { slug: 'dtf-merchandise' },
    update: {},
    create: {
      name: 'DTF / UV — Merchandise',
      slug: 'dtf-merchandise',
      printingMethod: PrintingMethod.SUBLIMATION,
      description: 'High-durability transfer for mugs and fabric mouse pads.',
      isActive: true,
    },
  });

  const zoneSpecs = [
    { name: 'Front', slug: 'front', side: PrintSide.FRONT },
    { name: 'Left Chest', slug: 'left-chest', side: PrintSide.FRONT },
    { name: 'Back', slug: 'back', side: PrintSide.BACK },
    { name: 'Left Sleeve', slug: 'left-sleeve', side: PrintSide.LEFT },
    { name: 'Right Sleeve', slug: 'right-sleeve', side: PrintSide.RIGHT },
    { name: 'Side A', slug: 'side-a', side: PrintSide.FRONT },
    { name: 'Side B', slug: 'side-b', side: PrintSide.BACK },
    { name: 'Top', slug: 'top', side: PrintSide.TOP },
  ];

  const zones: Record<string, string> = {};
  for (const zone of zoneSpecs) {
    const created = await prisma.printZone.upsert({
      where: { slug: zone.slug },
      update: {},
      create: zone,
    });
    zones[zone.slug] = created.id;
  }

  const sizeSpecs = [
    { name: 'Small · 10 × 10 cm', slug: 'small-10x10', width: 10, height: 10, unit: MeasurementUnit.CM },
    { name: 'Sleeve · 8 × 8 cm', slug: 'sleeve-8x8', width: 8, height: 8, unit: MeasurementUnit.CM },
    { name: 'A4 · 21 × 29.7 cm', slug: 'a4-21x29-7', width: 21, height: 29.7, unit: MeasurementUnit.CM },
    { name: 'A3 · 29.7 × 42 cm', slug: 'a3-29-7x42', width: 29.7, height: 42, unit: MeasurementUnit.CM },
    { name: 'Standard · 8 × 9 cm', slug: 'mug-8x9', width: 8, height: 9, unit: MeasurementUnit.CM },
    { name: 'Standard · 20 × 16 cm', slug: 'pad-20x16', width: 20, height: 16, unit: MeasurementUnit.CM },
  ];

  const printSizes: Record<string, string> = {};
  for (const size of sizeSpecs) {
    const created = await prisma.printSize.upsert({
      where: { slug: size.slug },
      update: {},
      create: {
        name: size.name,
        slug: size.slug,
        width: size.width,
        height: size.height,
        unit: size.unit,
        isActive: true,
      },
    });
    printSizes[size.slug] = created.id;
  }

  // Helper to attach primary + secondary images idempotently
  async function ensureProductImages(productId: string, slug: string, urls: string[], altBase: string) {
    const existingCount = await prisma.productImage.count({ where: { productId } });
    if (existingCount > 0) return;

    for (let i = 0; i < urls.length; i += 1) {
      const asset = await ensurePublicImageAsset(
        admin.id,
        `public/products/${slug}-${i + 1}.jpg`,
        `${slug}-${i + 1}.jpg`,
        'image/jpeg',
        urls[i],
        FileCategory.PRODUCT_IMAGE,
      );
      await prisma.productImage.create({
        data: {
          productId,
          fileAssetId: asset.id,
          altText: `${altBase} view ${i + 1}`,
          sortOrder: i,
          isPrimary: i === 0,
        },
      });
    }
  }

  // 5A. Classic Cotton T-Shirt
  const teeSlug = 'classic-cotton-t-shirt';
  let tee = await prisma.product.findUnique({ where: { slug: teeSlug } });
  if (!tee) {
    tee = await prisma.product.create({
      data: {
        name: 'Classic Cotton T-Shirt',
        slug: teeSlug,
        description:
          'A relaxed unisex silhouette in soft, substantial cotton. Finished with a ribbed crew neck and an easy drape for repeat wear.',
        skuPrefix: 'MAN-TS',
        categoryId: categories['t-shirts'],
        status: ProductStatus.ACTIVE,
        basePrice: 599,
        currency: 'INR',
        hasVariants: true,
        isCustomizable: true,
        allowPredefinedDesigns: true,
        allowCustomerUploads: true,
        badge: 'BESTSELLER',
        popularityScore: 98,
        careInstructions:
          'Wash inside out at 30°C on a gentle cycle. Air dry. Never iron directly over printed artwork.',
      },
    });

    const colorAttr = await prisma.productAttribute.create({
      data: { productId: tee.id, name: 'Colour', slug: 'colour', displayType: AttributeDisplayType.COLOR_SWATCH, sortOrder: 1 },
    });
    const materialAttr = await prisma.productAttribute.create({
      data: { productId: tee.id, name: 'Material', slug: 'material', displayType: AttributeDisplayType.MATERIAL, sortOrder: 2 },
    });
    const sizeAttr = await prisma.productAttribute.create({
      data: { productId: tee.id, name: 'Size', slug: 'size', displayType: AttributeDisplayType.SIZE, sortOrder: 3 },
    });

    const colorValues = await Promise.all([
      prisma.productAttributeValue.create({ data: { attributeId: colorAttr.id, value: 'Washed Black', metadata: { hex: '#242522' }, sortOrder: 1 } }),
      prisma.productAttributeValue.create({ data: { attributeId: colorAttr.id, value: 'Off-White', metadata: { hex: '#e5dfd2' }, sortOrder: 2 } }),
      prisma.productAttributeValue.create({ data: { attributeId: colorAttr.id, value: 'Olive', metadata: { hex: '#8b8c7b' }, sortOrder: 3 } }),
    ]);

    const materialValues = await Promise.all([
      prisma.productAttributeValue.create({ data: { attributeId: materialAttr.id, value: '180 GSM Cotton', metadata: { gsm: 180 }, sortOrder: 1 } }),
      prisma.productAttributeValue.create({ data: { attributeId: materialAttr.id, value: '220 GSM Cotton', metadata: { gsm: 220 }, sortOrder: 2 } }),
    ]);

    const sizeValues = await Promise.all(
      ['S', 'M', 'L', 'XL'].map((sizeLabel, idx) =>
        prisma.productAttributeValue.create({ data: { attributeId: sizeAttr.id, value: sizeLabel, sortOrder: idx + 1 } }),
      ),
    );

    for (const color of colorValues) {
      for (const material of materialValues) {
        for (const size of sizeValues) {
          const sku = `MAN-TS-${color.value.slice(0, 3).toUpperCase()}-${size.value}-${material.value.slice(0, 3)}`;
          const price = material.value.includes('220') ? 699 : 599;
          await prisma.productVariant.create({
            data: {
              productId: tee.id,
              sku,
              price,
              currency: 'INR',
              stockQuantity: 25,
              reservedQuantity: 0,
              lowStockThreshold: 10,
              isActive: true,
              attributeValues: {
                create: [
                  { attributeValueId: color.id },
                  { attributeValueId: material.id },
                  { attributeValueId: size.id },
                ],
              },
            },
          });
        }
      }
    }

    await prisma.productCustomizationConfig.create({
      data: {
        productId: tee.id,
        allowPredefinedDesigns: true,
        allowCustomerUploads: true,
        maxDesignsPerProduct: 4,
        isEnabled: true,
        defaultPrintProfileId: dtfStandard.id,
      },
    });

    await prisma.productPrintZone.createMany({
      data: [
        { productId: tee.id, printZoneId: zones['front'], printProfileId: dtfStandard.id, isEnabled: true, printableWidth: 300, printableHeight: 430, unit: MeasurementUnit.MM, coordinateConfig: { previewXPercent: 50, previewYPercent: 50 } },
        { productId: tee.id, printZoneId: zones['left-chest'], printProfileId: dtfStandard.id, isEnabled: true, printableWidth: 110, printableHeight: 110, unit: MeasurementUnit.MM, coordinateConfig: { previewXPercent: 59, previewYPercent: 35 } },
        { productId: tee.id, printZoneId: zones['back'], printProfileId: dtfStandard.id, isEnabled: true, printableWidth: 300, printableHeight: 430, unit: MeasurementUnit.MM, coordinateConfig: { previewXPercent: 50, previewYPercent: 50 } },
      ],
    });

    await prisma.productPrintSize.createMany({
      data: [
        { productId: tee.id, printZoneId: zones['front'], printSizeId: printSizes['small-10x10'], isEnabled: true },
        { productId: tee.id, printZoneId: zones['front'], printSizeId: printSizes['a4-21x29-7'], isEnabled: true },
        { productId: tee.id, printZoneId: zones['front'], printSizeId: printSizes['a3-29-7x42'], isEnabled: true },
        { productId: tee.id, printZoneId: zones['left-chest'], printSizeId: printSizes['small-10x10'], isEnabled: true },
        { productId: tee.id, printZoneId: zones['back'], printSizeId: printSizes['a4-21x29-7'], isEnabled: true },
        { productId: tee.id, printZoneId: zones['back'], printSizeId: printSizes['a3-29-7x42'], isEnabled: true },
      ],
    });
  } else {
    // Ensure A3 bounds and small print size compatibility stay valid
    await prisma.productPrintZone.updateMany({
      where: { productId: tee.id, printZoneId: { in: [zones['front'], zones['back']] } },
      data: { printableWidth: 300, printableHeight: 430 },
    });
  }
  await ensureProductImages(
    tee.id,
    teeSlug,
    [
      'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1000&q=80',
    ],
    'Classic Cotton T-Shirt',
  );

  // 5B. Oversized Heavyweight Tee
  const oversizedSlug = 'oversized-heavyweight-tee';
  let oversizedTee = await prisma.product.findUnique({ where: { slug: oversizedSlug } });
  if (!oversizedTee) {
    oversizedTee = await prisma.product.create({
      data: {
        name: 'Oversized Heavyweight Tee',
        slug: oversizedSlug,
        description:
          'Dropped shoulder block cut in dense 240 GSM combed cotton. Structured drape built for bold DTF back graphics and left-chest marks.',
        skuPrefix: 'MAN-OT',
        categoryId: categories['t-shirts'],
        status: ProductStatus.ACTIVE,
        basePrice: 799,
        currency: 'INR',
        hasVariants: true,
        isCustomizable: true,
        allowPredefinedDesigns: true,
        allowCustomerUploads: true,
        badge: 'HEAVYWEIGHT',
        popularityScore: 95,
        careInstructions: 'Cold gentle wash inside out. Do not tumble dry.',
      },
    });

    const cAttr = await prisma.productAttribute.create({ data: { productId: oversizedTee.id, name: 'Colour', slug: 'colour', displayType: AttributeDisplayType.COLOR_SWATCH, sortOrder: 1 } });
    const mAttr = await prisma.productAttribute.create({ data: { productId: oversizedTee.id, name: 'Material', slug: 'material', displayType: AttributeDisplayType.MATERIAL, sortOrder: 2 } });
    const sAttr = await prisma.productAttribute.create({ data: { productId: oversizedTee.id, name: 'Size', slug: 'size', displayType: AttributeDisplayType.SIZE, sortOrder: 3 } });

    const cVals = await Promise.all([
      prisma.productAttributeValue.create({ data: { attributeId: cAttr.id, value: 'Washed Black', metadata: { hex: '#242522' }, sortOrder: 1 } }),
      prisma.productAttributeValue.create({ data: { attributeId: cAttr.id, value: 'Stone Sand', metadata: { hex: '#d8cfbe' }, sortOrder: 2 } }),
    ]);
    const mVal = await prisma.productAttributeValue.create({
      data: { attributeId: mAttr.id, value: '240 GSM Heavy Cotton', metadata: { gsm: 240 }, sortOrder: 1 },
    });
    const sVals = await Promise.all(
      ['S', 'M', 'L', 'XL', 'XXL'].map((sz, i) =>
        prisma.productAttributeValue.create({ data: { attributeId: sAttr.id, value: sz, sortOrder: i + 1 } }),
      ),
    );

    for (const c of cVals) {
      for (const s of sVals) {
        await prisma.productVariant.create({
          data: {
            productId: oversizedTee.id,
            sku: `MAN-OT-${c.value.slice(0, 3).toUpperCase()}-${s.value}`,
            price: 799,
            currency: 'INR',
            stockQuantity: 20,
            reservedQuantity: 0,
            lowStockThreshold: 6,
            isActive: true,
            attributeValues: {
              create: [{ attributeValueId: c.id }, { attributeValueId: mVal.id }, { attributeValueId: s.id }],
            },
          },
        });
      }
    }

    await prisma.productCustomizationConfig.create({
      data: {
        productId: oversizedTee.id,
        allowPredefinedDesigns: true,
        allowCustomerUploads: true,
        maxDesignsPerProduct: 4,
        isEnabled: true,
        defaultPrintProfileId: dtfStandard.id,
      },
    });
    await prisma.productPrintZone.createMany({
      data: [
        { productId: oversizedTee.id, printZoneId: zones['front'], printProfileId: dtfStandard.id, isEnabled: true, printableWidth: 320, printableHeight: 430, unit: MeasurementUnit.MM, coordinateConfig: { previewXPercent: 50, previewYPercent: 50 } },
        { productId: oversizedTee.id, printZoneId: zones['left-chest'], printProfileId: dtfStandard.id, isEnabled: true, printableWidth: 110, printableHeight: 110, unit: MeasurementUnit.MM, coordinateConfig: { previewXPercent: 59, previewYPercent: 35 } },
        { productId: oversizedTee.id, printZoneId: zones['back'], printProfileId: dtfStandard.id, isEnabled: true, printableWidth: 320, printableHeight: 440, unit: MeasurementUnit.MM, coordinateConfig: { previewXPercent: 50, previewYPercent: 50 } },
        { productId: oversizedTee.id, printZoneId: zones['left-sleeve'], printProfileId: dtfStandard.id, isEnabled: true, printableWidth: 90, printableHeight: 90, unit: MeasurementUnit.MM, coordinateConfig: { previewXPercent: 25, previewYPercent: 45 } },
      ],
    });
    await prisma.productPrintSize.createMany({
      data: [
        { productId: oversizedTee.id, printZoneId: zones['front'], printSizeId: printSizes['small-10x10'], isEnabled: true },
        { productId: oversizedTee.id, printZoneId: zones['front'], printSizeId: printSizes['a4-21x29-7'], isEnabled: true },
        { productId: oversizedTee.id, printZoneId: zones['front'], printSizeId: printSizes['a3-29-7x42'], isEnabled: true },
        { productId: oversizedTee.id, printZoneId: zones['left-chest'], printSizeId: printSizes['small-10x10'], isEnabled: true },
        { productId: oversizedTee.id, printZoneId: zones['back'], printSizeId: printSizes['a4-21x29-7'], isEnabled: true },
        { productId: oversizedTee.id, printZoneId: zones['back'], printSizeId: printSizes['a3-29-7x42'], isEnabled: true },
        { productId: oversizedTee.id, printZoneId: zones['left-sleeve'], printSizeId: printSizes['sleeve-8x8'], isEnabled: true },
      ],
    });
  }
  await ensureProductImages(
    oversizedTee.id,
    oversizedSlug,
    [
      'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1503341504253-dff4815485f1?auto=format&fit=crop&w=1000&q=80',
    ],
    'Oversized Heavyweight Tee',
  );

  // 5C. Botanical Study Printed Tee (predefined edition)
  const printedTeeSlug = 'botanical-study-printed-tee';
  let printedTee = await prisma.product.findUnique({ where: { slug: printedTeeSlug } });
  if (!printedTee) {
    printedTee = await prisma.product.create({
      data: {
        name: 'Botanical Study Printed Tee',
        slug: printedTeeSlug,
        description:
          'Finished garment-dyed tee paired with MANOC archival botanical artwork. Ready to wear straight from the print studio.',
        skuPrefix: 'MAN-PR',
        categoryId: categories['t-shirts'],
        status: ProductStatus.ACTIVE,
        basePrice: 899,
        currency: 'INR',
        hasVariants: true,
        isCustomizable: true,
        allowPredefinedDesigns: true,
        allowCustomerUploads: false,
        badge: 'PRE-PRINTED',
        popularityScore: 90,
        careInstructions: 'Gentle wash at 30°C inside out.',
      },
    });
    const cAttr = await prisma.productAttribute.create({ data: { productId: printedTee.id, name: 'Colour', slug: 'colour', displayType: AttributeDisplayType.COLOR_SWATCH, sortOrder: 1 } });
    const sAttr = await prisma.productAttribute.create({ data: { productId: printedTee.id, name: 'Size', slug: 'size', displayType: AttributeDisplayType.SIZE, sortOrder: 2 } });
    const cVal = await prisma.productAttributeValue.create({ data: { attributeId: cAttr.id, value: 'Off-White', metadata: { hex: '#e5dfd2' }, sortOrder: 1 } });
    const sVals = await Promise.all(['S', 'M', 'L', 'XL'].map((sz, i) => prisma.productAttributeValue.create({ data: { attributeId: sAttr.id, value: sz, sortOrder: i + 1 } })));
    for (const s of sVals) {
      await prisma.productVariant.create({
        data: {
          productId: printedTee.id,
          sku: `MAN-PR-OFF-${s.value}`,
          price: 899,
          currency: 'INR',
          stockQuantity: 18,
          reservedQuantity: 0,
          lowStockThreshold: 5,
          isActive: true,
          attributeValues: { create: [{ attributeValueId: cVal.id }, { attributeValueId: s.id }] },
        },
      });
    }
    await prisma.productCustomizationConfig.create({
      data: { productId: printedTee.id, allowPredefinedDesigns: true, allowCustomerUploads: false, maxDesignsPerProduct: 2, isEnabled: true, defaultPrintProfileId: dtfStandard.id },
    });
    await prisma.productPrintZone.createMany({
      data: [
        { productId: printedTee.id, printZoneId: zones['front'], printProfileId: dtfStandard.id, isEnabled: true, printableWidth: 300, printableHeight: 430, unit: MeasurementUnit.MM, coordinateConfig: { previewXPercent: 50, previewYPercent: 50 } },
        { productId: printedTee.id, printZoneId: zones['back'], printProfileId: dtfStandard.id, isEnabled: true, printableWidth: 300, printableHeight: 430, unit: MeasurementUnit.MM, coordinateConfig: { previewXPercent: 50, previewYPercent: 50 } },
      ],
    });
    await prisma.productPrintSize.createMany({
      data: [
        { productId: printedTee.id, printZoneId: zones['front'], printSizeId: printSizes['a4-21x29-7'], isEnabled: true },
        { productId: printedTee.id, printZoneId: zones['back'], printSizeId: printSizes['a3-29-7x42'], isEnabled: true },
      ],
    });
  }
  await ensureProductImages(
    printedTee.id,
    printedTeeSlug,
    ['/images/manoc-printed-campaign.png', '/images/manoc-campaign.png'],
    'Botanical Study Printed Tee',
  );

  // 5D. Relaxed Essential Pants
  const pantsSlug = 'relaxed-essential-pants';
  let pants = await prisma.product.findUnique({ where: { slug: pantsSlug } });
  if (!pants) {
    pants = await prisma.product.create({
      data: {
        name: 'Relaxed Essential Pants',
        slug: pantsSlug,
        description:
          'Straight-leg everyday trousers cut in brushed cotton twill with an elasticated drawstring waist and subtle thigh print placement.',
        skuPrefix: 'MAN-PT',
        categoryId: categories['pants'],
        status: ProductStatus.ACTIVE,
        basePrice: 1499,
        currency: 'INR',
        hasVariants: true,
        isCustomizable: true,
        allowPredefinedDesigns: true,
        allowCustomerUploads: true,
        popularityScore: 86,
        careInstructions: 'Cold wash. Line dry.',
      },
    });
    const cAttr = await prisma.productAttribute.create({ data: { productId: pants.id, name: 'Colour', slug: 'colour', displayType: AttributeDisplayType.COLOR_SWATCH, sortOrder: 1 } });
    const sAttr = await prisma.productAttribute.create({ data: { productId: pants.id, name: 'Size', slug: 'size', displayType: AttributeDisplayType.SIZE, sortOrder: 2 } });
    const cVals = await Promise.all([
      prisma.productAttributeValue.create({ data: { attributeId: cAttr.id, value: 'Charcoal', metadata: { hex: '#2f312e' }, sortOrder: 1 } }),
      prisma.productAttributeValue.create({ data: { attributeId: cAttr.id, value: 'Oatmeal', metadata: { hex: '#dcd3c3' }, sortOrder: 2 } }),
    ]);
    const sVals = await Promise.all(['28', '30', '32', '34'].map((sz, i) => prisma.productAttributeValue.create({ data: { attributeId: sAttr.id, value: sz, sortOrder: i + 1 } })));
    for (const c of cVals) {
      for (const s of sVals) {
        await prisma.productVariant.create({
          data: {
            productId: pants.id,
            sku: `MAN-PT-${c.value.slice(0, 3).toUpperCase()}-${s.value}`,
            price: 1499,
            currency: 'INR',
            stockQuantity: 15,
            reservedQuantity: 0,
            lowStockThreshold: 5,
            isActive: true,
            attributeValues: { create: [{ attributeValueId: c.id }, { attributeValueId: s.id }] },
          },
        });
      }
    }
    await prisma.productCustomizationConfig.create({
      data: { productId: pants.id, allowPredefinedDesigns: true, allowCustomerUploads: true, maxDesignsPerProduct: 2, isEnabled: true, defaultPrintProfileId: dtfStandard.id },
    });
    await prisma.productPrintZone.createMany({
      data: [
        { productId: pants.id, printZoneId: zones['front'], printProfileId: dtfStandard.id, isEnabled: true, printableWidth: 120, printableHeight: 120, unit: MeasurementUnit.MM, coordinateConfig: { previewXPercent: 38, previewYPercent: 45 } },
        { productId: pants.id, printZoneId: zones['back'], printProfileId: dtfStandard.id, isEnabled: true, printableWidth: 120, printableHeight: 120, unit: MeasurementUnit.MM, coordinateConfig: { previewXPercent: 50, previewYPercent: 45 } },
      ],
    });
    await prisma.productPrintSize.createMany({
      data: [
        { productId: pants.id, printZoneId: zones['front'], printSizeId: printSizes['small-10x10'], isEnabled: true },
        { productId: pants.id, printZoneId: zones['back'], printSizeId: printSizes['small-10x10'], isEnabled: true },
      ],
    });
  }
  await ensureProductImages(
    pants.id,
    pantsSlug,
    [
      'https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=1000&q=80',
    ],
    'Relaxed Essential Pants',
  );

  // 5E. The Studio Mouse Pad
  const padSlug = 'the-studio-mouse-pad';
  let pad = await prisma.product.findUnique({ where: { slug: padSlug } });
  if (!pad) {
    pad = await prisma.product.create({
      data: {
        name: 'The Studio Mouse Pad',
        slug: padSlug,
        description:
          'Smooth stitched-edge fabric surface with high-grip natural rubber base. Full-colour sublimation print ready for desk objects.',
        skuPrefix: 'MAN-MP',
        categoryId: categories['mouse-pads'],
        status: ProductStatus.ACTIVE,
        basePrice: 549,
        currency: 'INR',
        hasVariants: true,
        isCustomizable: true,
        allowPredefinedDesigns: true,
        allowCustomerUploads: true,
        popularityScore: 84,
        careInstructions: 'Wipe gently with a damp microfibre cloth.',
      },
    });
    const cAttr = await prisma.productAttribute.create({ data: { productId: pad.id, name: 'Colour', slug: 'colour', displayType: AttributeDisplayType.COLOR_SWATCH, sortOrder: 1 } });
    const sAttr = await prisma.productAttribute.create({ data: { productId: pad.id, name: 'Format', slug: 'size', displayType: AttributeDisplayType.SIZE, sortOrder: 2 } });
    const cVals = await Promise.all([
      prisma.productAttributeValue.create({ data: { attributeId: cAttr.id, value: 'Matte Charcoal', metadata: { hex: '#232421' }, sortOrder: 1 } }),
      prisma.productAttributeValue.create({ data: { attributeId: cAttr.id, value: 'Warm Putty', metadata: { hex: '#dad3c6' }, sortOrder: 2 } }),
    ]);
    const sVals = await Promise.all([
      prisma.productAttributeValue.create({ data: { attributeId: sAttr.id, value: 'Standard 24×20cm', sortOrder: 1 } }),
      prisma.productAttributeValue.create({ data: { attributeId: sAttr.id, value: 'Desk Mat 40×30cm', sortOrder: 2 } }),
    ]);
    for (const c of cVals) {
      for (const s of sVals) {
        const isDesk = s.value.includes('Desk');
        await prisma.productVariant.create({
          data: {
            productId: pad.id,
            sku: `MAN-MP-${c.value.slice(0, 3).toUpperCase()}-${isDesk ? 'DSK' : 'STD'}`,
            price: isDesk ? 749 : 549,
            currency: 'INR',
            stockQuantity: 30,
            reservedQuantity: 0,
            lowStockThreshold: 8,
            isActive: true,
            attributeValues: { create: [{ attributeValueId: c.id }, { attributeValueId: s.id }] },
          },
        });
      }
    }
    await prisma.productCustomizationConfig.create({
      data: { productId: pad.id, allowPredefinedDesigns: true, allowCustomerUploads: true, maxDesignsPerProduct: 2, isEnabled: true, defaultPrintProfileId: dtfMerch.id },
    });
    await prisma.productPrintZone.create({
      data: { productId: pad.id, printZoneId: zones['top'], printProfileId: dtfMerch.id, isEnabled: true, printableWidth: 220, printableHeight: 180, unit: MeasurementUnit.MM, coordinateConfig: { previewXPercent: 50, previewYPercent: 50 } },
    });
    await prisma.productPrintSize.createMany({
      data: [
        { productId: pad.id, printZoneId: zones['top'], printSizeId: printSizes['pad-20x16'], isEnabled: true },
        { productId: pad.id, printZoneId: zones['top'], printSizeId: printSizes['small-10x10'], isEnabled: true },
      ],
    });
  }
  await ensureProductImages(
    pad.id,
    padSlug,
    [
      'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=1000&q=80',
    ],
    'The Studio Mouse Pad',
  );

  // 5F. Everyday Ceramic Mug
  const mugSlug = 'everyday-ceramic-mug';
  let mug = await prisma.product.findUnique({ where: { slug: mugSlug } });
  if (!mug) {
    mug = await prisma.product.create({
      data: {
        name: 'Everyday Ceramic Mug',
        slug: mugSlug,
        description:
          '330 ml stoneware mug with crisp matte glaze and high-resolution sublimation artwork wrap across Side A and Side B.',
        skuPrefix: 'MAN-MG',
        categoryId: categories['mugs'],
        status: ProductStatus.ACTIVE,
        basePrice: 449,
        currency: 'INR',
        hasVariants: true,
        isCustomizable: true,
        allowPredefinedDesigns: true,
        allowCustomerUploads: true,
        popularityScore: 88,
        careInstructions: 'Top-rack dishwasher safe. Hand wash recommended for extended print vibrancy.',
      },
    });
    const cAttr = await prisma.productAttribute.create({ data: { productId: mug.id, name: 'Glaze', slug: 'colour', displayType: AttributeDisplayType.COLOR_SWATCH, sortOrder: 1 } });
    const sAttr = await prisma.productAttribute.create({ data: { productId: mug.id, name: 'Capacity', slug: 'size', displayType: AttributeDisplayType.SIZE, sortOrder: 2 } });
    const cVals = await Promise.all([
      prisma.productAttributeValue.create({ data: { attributeId: cAttr.id, value: 'Chalk White', metadata: { hex: '#f2efe9' }, sortOrder: 1 } }),
      prisma.productAttributeValue.create({ data: { attributeId: cAttr.id, value: 'Sage Matte', metadata: { hex: '#909686' }, sortOrder: 2 } }),
    ]);
    const sVal = await prisma.productAttributeValue.create({ data: { attributeId: sAttr.id, value: '330 ml', sortOrder: 1 } });
    for (const c of cVals) {
      await prisma.productVariant.create({
        data: {
          productId: mug.id,
          sku: `MAN-MG-${c.value.slice(0, 3).toUpperCase()}-330`,
          price: 449,
          currency: 'INR',
          stockQuantity: 40,
          reservedQuantity: 0,
          lowStockThreshold: 10,
          isActive: true,
          attributeValues: { create: [{ attributeValueId: c.id }, { attributeValueId: sVal.id }] },
        },
      });
    }
    await prisma.productCustomizationConfig.create({
      data: { productId: mug.id, allowPredefinedDesigns: true, allowCustomerUploads: true, maxDesignsPerProduct: 2, isEnabled: true, defaultPrintProfileId: dtfMerch.id },
    });
    await prisma.productPrintZone.createMany({
      data: [
        { productId: mug.id, printZoneId: zones['side-a'], printProfileId: dtfMerch.id, isEnabled: true, printableWidth: 90, printableHeight: 95, unit: MeasurementUnit.MM, coordinateConfig: { previewXPercent: 46, previewYPercent: 50 } },
        { productId: mug.id, printZoneId: zones['side-b'], printProfileId: dtfMerch.id, isEnabled: true, printableWidth: 90, printableHeight: 95, unit: MeasurementUnit.MM, coordinateConfig: { previewXPercent: 46, previewYPercent: 50 } },
      ],
    });
    await prisma.productPrintSize.createMany({
      data: [
        { productId: mug.id, printZoneId: zones['side-a'], printSizeId: printSizes['mug-8x9'], isEnabled: true },
        { productId: mug.id, printZoneId: zones['side-b'], printSizeId: printSizes['mug-8x9'], isEnabled: true },
      ],
    });
  }
  await ensureProductImages(
    mug.id,
    mugSlug,
    [
      'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1577937927133-66ef06acdf18?auto=format&fit=crop&w=1000&q=80',
    ],
    'Everyday Ceramic Mug',
  );

  // 6. Complete Design Library (all 6 MANOC designs mapped to SVG assets)
  const designSpecs = [
    {
      name: 'Field Notes',
      slug: 'field-notes',
      category: 'Botanical',
      description: 'Botanical forms from the MANOC archive.',
      story: 'A small study in growing slowly. Made for everyday wandering.',
      file: '/designs/field-notes.svg',
      products: [tee.id, oversizedTee.id, printedTee.id, mug.id, pad.id],
      zones: [zones['front'], zones['left-chest'], zones['back'], zones['side-a'], zones['side-b'], zones['top']],
      sizes: [printSizes['small-10x10'], printSizes['a4-21x29-7'], printSizes['a3-29-7x42'], printSizes['mug-8x9'], printSizes['pad-20x16']],
    },
    {
      name: 'Slow Days Club',
      slug: 'slow-days-club',
      category: 'Editorial',
      description: 'Soft serif emblem with quiet studio balance.',
      story: 'For quiet mornings, long walks, and unhurried routines.',
      file: '/designs/slow-days.svg',
      products: [tee.id, oversizedTee.id, printedTee.id, pants.id, mug.id],
      zones: [zones['front'], zones['left-chest'], zones['back'], zones['side-a']],
      sizes: [printSizes['small-10x10'], printSizes['a4-21x29-7'], printSizes['a3-29-7x42'], printSizes['mug-8x9']],
    },
    {
      name: 'After Hours',
      slug: 'after-hours',
      category: 'Editorial',
      description: 'Minimal monochrome nocturnal print study.',
      story: 'Minimal linework built for tonal monochrome printing.',
      file: '/designs/after-hours.svg',
      products: [tee.id, oversizedTee.id, pad.id],
      zones: [zones['front'], zones['back'], zones['left-sleeve'], zones['top']],
      sizes: [printSizes['small-10x10'], printSizes['sleeve-8x8'], printSizes['a4-21x29-7'], printSizes['a3-29-7x42'], printSizes['pad-20x16']],
    },
    {
      name: 'Studio 01',
      slug: 'studio-01',
      category: 'Typography',
      description: 'Clean utility mark designed for chest & back balance.',
      story: 'Clean utility lettering balanced for left chest and centre placements.',
      file: '/designs/studio-01.svg',
      products: [tee.id, oversizedTee.id, pants.id, pad.id, mug.id],
      zones: [zones['front'], zones['left-chest'], zones['back'], zones['top'], zones['side-a']],
      sizes: [printSizes['small-10x10'], printSizes['a4-21x29-7'], printSizes['a3-29-7x42'], printSizes['pad-20x16'], printSizes['mug-8x9']],
    },
    {
      name: 'Off Grid',
      slug: 'off-grid',
      category: 'Geometric',
      description: 'Architectural grid mark for heavyweight textiles.',
      story: 'Structured architectural lines for heavyweight tees and desk mats.',
      file: '/designs/off-grid.svg',
      products: [oversizedTee.id, tee.id, pad.id],
      zones: [zones['front'], zones['back'], zones['top']],
      sizes: [printSizes['a4-21x29-7'], printSizes['a3-29-7x42'], printSizes['pad-20x16']],
    },
    {
      name: 'Wave Form',
      slug: 'wave-form',
      category: 'Abstract',
      description: 'Continuous wave contour for apparel and ceramic wraps.',
      story: 'Fluid rhythmic geometry designed for chest, back, and mug surfaces.',
      file: '/designs/wave-form.svg',
      products: [tee.id, oversizedTee.id, mug.id, pad.id],
      zones: [zones['front'], zones['left-chest'], zones['back'], zones['side-a'], zones['side-b'], zones['top']],
      sizes: [printSizes['small-10x10'], printSizes['a4-21x29-7'], printSizes['a3-29-7x42'], printSizes['mug-8x9'], printSizes['pad-20x16']],
    },
  ];

  for (const spec of designSpecs) {
    const filename = spec.file.split('/').pop() ?? `${spec.slug}.svg`;
    const asset = await ensurePublicImageAsset(
      admin.id,
      `public/designs/${filename}`,
      filename,
      'image/svg+xml',
      spec.file,
      FileCategory.DESIGN_ARTWORK,
    );

    const existing = await prisma.design.findUnique({ where: { slug: spec.slug } });
    const design =
      existing ??
      (await prisma.design.create({
        data: {
          name: spec.name,
          slug: spec.slug,
          category: spec.category,
          description: spec.description,
          story: spec.story,
          fileAssetId: asset.id,
          previewAssetId: asset.id,
          status: DesignStatus.ACTIVE,
        },
      }));

    for (const productId of spec.products) {
      await prisma.designProductCompatibility.upsert({
        where: { designId_productId: { designId: design.id, productId } },
        update: {},
        create: { designId: design.id, productId },
      });
    }
    for (const printZoneId of spec.zones) {
      await prisma.designZoneCompatibility.upsert({
        where: { designId_printZoneId: { designId: design.id, printZoneId } },
        update: {},
        create: { designId: design.id, printZoneId },
      });
    }
    for (const printSizeId of spec.sizes) {
      await prisma.designPrintSizeCompatibility.upsert({
        where: { designId_printSizeId: { designId: design.id, printSizeId } },
        update: {},
        create: { designId: design.id, printSizeId },
      });
    }
  }

  // 7. Pricing Rules & Bulk Tiers
  const desiredRules = [
    {
      name: 'Heavyweight 240 GSM Material',
      description: 'Premium heavyweight fabric surcharge for 240 GSM variants',
      scope: PricingScope.GLOBAL,
      priority: 5,
      adjustmentType: AdjustmentType.FIXED_PER_UNIT,
      adjustmentValue: 50,
      isDiscount: false,
      condition: {
        conditionType: PricingConditionType.ATTRIBUTE_VALUE,
        operator: 'EQ',
        value: { attributeSlug: 'material', value: '240 GSM Heavy Cotton' },
      },
    },
    {
      name: 'XXL & Above Size Surcharge',
      description: 'Additional blank fabric cost for XXL garments',
      scope: PricingScope.GLOBAL,
      priority: 8,
      adjustmentType: AdjustmentType.FIXED_PER_UNIT,
      adjustmentValue: 40,
      isDiscount: false,
      condition: {
        conditionType: PricingConditionType.ATTRIBUTE_VALUE,
        operator: 'EQ',
        value: { attributeSlug: 'size', value: 'XXL' },
      },
    },
    {
      name: 'A4 Standard Print Surcharge',
      description: 'DTF print application for A4 placement',
      scope: PricingScope.GLOBAL,
      priority: 9,
      adjustmentType: AdjustmentType.FIXED_PER_UNIT,
      adjustmentValue: 80,
      isDiscount: false,
      condition: {
        conditionType: PricingConditionType.PRINT_SIZE,
        operator: 'EQ',
        value: { slug: 'a4-21x29-7' },
      },
    },
    {
      name: 'A3 Large Print Surcharge',
      description: 'Additional charge for A3-scale DTF print',
      scope: PricingScope.GLOBAL,
      priority: 10,
      adjustmentType: AdjustmentType.FIXED_PER_UNIT,
      adjustmentValue: 120,
      isDiscount: false,
      condition: {
        conditionType: PricingConditionType.PRINT_SIZE,
        operator: 'EQ',
        value: { slug: 'a3-29-7x42' },
      },
    },
    {
      name: 'Multi-Placement Handling',
      description: 'Second print pass fee when applying 2 or more placements',
      scope: PricingScope.GLOBAL,
      priority: 15,
      adjustmentType: AdjustmentType.FIXED_PER_UNIT,
      adjustmentValue: 60,
      isDiscount: false,
      condition: {
        conditionType: PricingConditionType.DESIGN_COUNT_MIN,
        operator: 'GTE',
        value: { count: 2 },
      },
    },
  ];

  for (const r of desiredRules) {
    const existingRule = await prisma.pricingRule.findFirst({ where: { name: r.name } });
    if (!existingRule) {
      await prisma.pricingRule.create({
        data: {
          name: r.name,
          description: r.description,
          scope: r.scope,
          priority: r.priority,
          adjustmentType: r.adjustmentType,
          adjustmentValue: r.adjustmentValue,
          isDiscount: r.isDiscount,
          isActive: true,
          conditions: { create: [r.condition] },
        },
      });
    }
  }

  const existingTiers = await prisma.bulkPricingTier.count();
  if (existingTiers === 0) {
    await prisma.bulkPricingTier.createMany({
      data: [
        {
          minQuantity: 25,
          maxQuantity: 49,
          discountType: AdjustmentType.PERCENTAGE,
          discountValue: 8,
          isActive: true,
        },
        {
          minQuantity: 50,
          maxQuantity: null,
          discountType: AdjustmentType.PERCENTAGE,
          discountValue: 12,
          isActive: true,
        },
      ],
    });
  }

  void customer;
  console.log('Seed completed successfully:', {
    adminEmail: admin.email,
    customerEmail: customer.email,
    products: [teeSlug, oversizedSlug, printedTeeSlug, pantsSlug, padSlug, mugSlug],
    designs: designSpecs.map((d) => d.slug),
  });
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
