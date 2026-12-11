import { apiRequest } from './api';

export interface PublicSettings {
  currency: string;
  shipping: {
    defaultShippingCharge: number;
    freeShippingThreshold: number;
    dispatchTime: string;
  };
  cod: {
    enabled: boolean;
    maxOrderValue: number;
  };
  contact: {
    phone: string;
    whatsapp: string;
    supportEmail: string;
    businessHours: string;
  };
  homepage?: {
    announcementText: string;
    announcementRightText: string;
    heroEyebrow: string;
    heroHeadingLine1: string;
    heroHeadingItalic: string;
    heroSubtitle: string;
    heroCtaLabel: string;
    heroImageUrl: string;
    heroImageAssetId?: string | null;
    heroBadgeText: string;
  };
}

export interface ApiCategory {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  sortOrder?: number;
  imageAsset?: {
    id: string;
    publicUrl: string | null;
  } | null;
}

export interface ApiProductAttribute {
  id?: string;
  name: string;
  slug: string;
  displayType?: string;
  values: Array<{
    id?: string;
    value: string;
    metadata?: { hex?: string; gsm?: number } | null;
  }>;
}

export interface ApiProductCard {
  id: string;
  name: string;
  slug: string;
  badge?: string | null;
  startingPrice: number;
  currency: string;
  isCustomizable: boolean;
  allowPredefinedDesigns: boolean;
  allowCustomerUploads: boolean;
  popularityScore?: number;
  category: ApiCategory;
  primaryImage: string | null;
  attributes?: ApiProductAttribute[];
  inStock: boolean;
  variantCount: number;
}

export interface ApiProductVariant {
  id: string;
  sku: string;
  price: number;
  compareAtPrice?: number | null;
  stockQuantity: number;
  reservedQuantity: number;
  availableStock: number;
  attributeValues: Array<{
    attributeValueId: string;
    attributeValue: {
      id: string;
      value: string;
      metadata?: { hex?: string; gsm?: number } | null;
      attribute: { id: string; name: string; slug: string };
    };
  }>;
}

export interface ApiPrintZoneConfig {
  id: string;
  printZoneId: string;
  name: string;
  slug: string;
  side: string;
  printableWidth: number;
  printableHeight: number;
  unit: string;
  coordinateConfig?: { previewXPercent?: number; previewYPercent?: number } | null;
  printProfile?: { id: string; name: string; printingMethod: string } | null;
}

export interface ApiPrintSizeConfig {
  id: string;
  printSizeId: string;
  printZoneId: string | null;
  name: string;
  slug: string;
  width: number;
  height: number;
  unit: string;
}

export interface ApiProductDetail {
  id: string;
  name: string;
  slug: string;
  description: string;
  skuPrefix?: string;
  basePrice: number;
  currency: string;
  badge?: string | null;
  careInstructions?: string | null;
  isCustomizable: boolean;
  allowPredefinedDesigns: boolean;
  allowCustomerUploads: boolean;
  category: ApiCategory;
  images: Array<{
    id: string;
    altText?: string | null;
    isPrimary: boolean;
    fileAsset: { publicUrl: string | null };
  }>;
  attributes: ApiProductAttribute[];
  variants: ApiProductVariant[];
}

export interface ApiDesign {
  id: string;
  name: string;
  slug: string;
  category: string;
  description?: string | null;
  story?: string | null;
  artworkUrl: string | null;
  compatibleProducts: Array<{
    id: string;
    name: string;
    slug: string;
    basePrice: number;
    currency: string;
    category?: ApiCategory;
  }>;
  compatibleZones: Array<{ id: string; name: string; slug: string; side: string }>;
  compatibleSizes: Array<{
    id: string;
    name: string;
    slug: string;
    width: number;
    height: number;
    unit: string;
  }>;
}

export interface PricingCalculationResult {
  currency: string;
  productId: string;
  variantId: string | null;
  quantity: number;
  baseUnitPrice: number;
  baseSubtotal: number;
  adjustmentsTotal: number;
  discountTotal: number;
  unitPrice: number;
  lineTotal: number;
  breakdownLines: Array<{
    label: string;
    type: 'BASE' | 'RULE' | 'BULK_DISCOUNT';
    ruleId?: string;
    amount: number;
    isDiscount: boolean;
  }>;
}

export interface UiProduct {
  id: string;
  slug: string;
  name: string;
  category: string;
  categorySlug: string;
  price: number;
  imageUrl: string;
  gallery: string[];
  badge: string;
  colors: string[];
  colorNames: string[];
  sizes: string[];
  materials: Array<{ name: string; extra: number }>;
  variants: ApiProductVariant[];
  inStock: boolean;
  popularity: number;
  customisable: boolean;
  allowPredefinedDesigns: boolean;
  allowCustomerUploads: boolean;
  design: string;
  description: string;
  careInstructions: string;
  detailedLoaded: boolean;
}

export function formatInr(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  const hasFraction = Math.abs(rounded % 1) > 0.001;
  return `₹${rounded.toLocaleString('en-IN', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function normalizeCategoryLabel(nameOrSlug: string): string {
  const lower = nameOrSlug.toLowerCase();
  if (lower.includes('t-shirt') || lower === 't-shirts') return 'T-shirts';
  if (lower.includes('pant')) return 'Pants';
  if (lower.includes('mouse')) return 'Mouse pads';
  if (lower.includes('mug')) return 'Mugs';
  return nameOrSlug;
}

export function findMatchingVariant(
  product: UiProduct,
  colourName: string,
  materialName: string,
  sizeName: string,
): ApiProductVariant | undefined {
  return product.variants.find((v) => {
    const attrs = v.attributeValues ?? [];
    const getAttr = (slug: string) =>
      attrs.find((a) => a.attributeValue.attribute.slug === slug)?.attributeValue.value;

    const cVal = getAttr('colour') ?? getAttr('color');
    const mVal = getAttr('material');
    const sVal = getAttr('size') ?? getAttr('capacity') ?? getAttr('format');

    const cOk = !cVal || cVal === colourName;
    const mOk = !mVal || materialName === 'Standard finish' || mVal === materialName;
    const sOk = !sVal || sizeName === 'One size' || sVal === sizeName;
    return cOk && mOk && sOk;
  });
}

function extractAttributesForUi(attributes: ApiProductAttribute[] = []) {
  const colorAttr = attributes.find((a) => a.slug === 'colour' || a.slug === 'color');
  const materialAttr = attributes.find((a) => a.slug === 'material');
  const sizeAttr = attributes.find(
    (a) => a.slug === 'size' || a.slug === 'capacity' || a.slug === 'format',
  );

  const colorEntries = colorAttr?.values.length
    ? colorAttr.values.map((v) => [v.value, v.metadata?.hex ?? '#292d26'] as [string, string])
    : [['Original', '#292d26'] as [string, string]];

  const materialNames = materialAttr?.values.length
    ? materialAttr.values.map((v) => v.value)
    : ['Standard finish'];

  const sizes = sizeAttr?.values.length ? sizeAttr.values.map((v) => v.value) : ['One size'];
  return { colorEntries, materialNames, sizes };
}

export function mapApiProductCardToUiProduct(card: ApiProductCard): UiProduct {
  const { colorEntries, materialNames, sizes } = extractAttributesForUi(card.attributes);
  const imageUrl = card.primaryImage ?? '';

  return {
    id: card.id,
    slug: card.slug,
    name: card.name,
    category: normalizeCategoryLabel(card.category?.name ?? 'T-shirts'),
    categorySlug: card.category?.slug ?? 't-shirts',
    price: Number(card.startingPrice),
    imageUrl,
    gallery: [imageUrl],
    badge: card.badge ?? '',
    colors: colorEntries.map(([, hex]) => hex),
    colorNames: colorEntries.map(([name]) => name),
    sizes,
    materials: materialNames.map((name) => ({ name, extra: 0 })),
    variants: [],
    inStock: card.inStock,
    popularity: card.popularityScore ?? 50,
    customisable: card.isCustomizable,
    allowPredefinedDesigns: card.allowPredefinedDesigns,
    allowCustomerUploads: card.allowCustomerUploads,
    design: card.badge === 'PRE-PRINTED' ? 'MANOC Print Edition' : 'Original solid',
    description: `${card.name} crafted in breathable studio-grade finish.`,
    careInstructions: 'Follow standard garment or merchandise care instructions.',
    detailedLoaded: false,
  };
}

export function mapApiProductDetailToUiProduct(detail: ApiProductDetail): UiProduct {
  const { colorEntries, materialNames, sizes } = extractAttributesForUi(detail.attributes);
  const basePrice = Number(detail.basePrice);
  const materials = materialNames.map((name) => {
    const matchedPrices = detail.variants
      .filter((v) =>
        v.attributeValues.some(
          (av) => av.attributeValue.attribute.slug === 'material' && av.attributeValue.value === name,
        ),
      )
      .map((v) => Number(v.price));
    const minMatPrice = matchedPrices.length ? Math.min(...matchedPrices) : basePrice;
    return { name, extra: Math.max(0, minMatPrice - basePrice) };
  });

  const gallery = detail.images
    .map((img) => img.fileAsset?.publicUrl)
    .filter((u): u is string => Boolean(u));
  const fallbackImg = gallery[0] ?? '';

  return {
    id: detail.id,
    slug: detail.slug,
    name: detail.name,
    category: normalizeCategoryLabel(detail.category?.name ?? 'T-shirts'),
    categorySlug: detail.category?.slug ?? 't-shirts',
    price: basePrice,
    imageUrl: fallbackImg,
    gallery: gallery.length ? gallery : [fallbackImg],
    badge: detail.badge ?? '',
    colors: colorEntries.map(([, hex]) => hex),
    colorNames: colorEntries.map(([name]) => name),
    sizes,
    materials,
    variants: detail.variants ?? [],
    inStock: detail.variants.some((v) => v.availableStock > 0),
    popularity: 90,
    customisable: detail.isCustomizable,
    allowPredefinedDesigns: detail.allowPredefinedDesigns,
    allowCustomerUploads: detail.allowCustomerUploads,
    design: detail.badge === 'PRE-PRINTED' ? 'MANOC Print Edition' : 'Original solid',
    description: detail.description,
    careInstructions: detail.careInstructions ?? 'Wash gentle inside out.',
    detailedLoaded: true,
  };
}

export async function fetchPublicSettings(): Promise<PublicSettings> {
  const res = await apiRequest<PublicSettings>('/settings/public');
  return res.data;
}

export async function fetchCategories(): Promise<ApiCategory[]> {
  const res = await apiRequest<ApiCategory[]>('/categories');
  return res.data;
}

export async function fetchProducts(params?: {
  page?: number;
  limit?: number;
  category?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: string;
}): Promise<{ items: ApiProductCard[]; meta?: { total?: number } }> {
  const searchParams = new URLSearchParams();
  searchParams.set('limit', String(params?.limit ?? 50));
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.category) searchParams.set('category', params.category);
  if (params?.search) searchParams.set('search', params.search);
  if (params?.sortBy) searchParams.set('sortBy', params.sortBy);
  if (params?.sortOrder) searchParams.set('sortOrder', params.sortOrder);
  const res = await apiRequest<ApiProductCard[]>(`/products?${searchParams.toString()}`);
  return {
    items: Array.isArray(res.data) ? res.data : [],
    meta: res.meta as { total?: number } | undefined,
  };
}

export async function fetchProductBySlug(slug: string): Promise<ApiProductDetail> {
  const res = await apiRequest<ApiProductDetail>(`/products/${encodeURIComponent(slug)}`);
  return res.data;
}

export async function fetchCustomizationConfig(productId: string): Promise<{
  productId: string;
  isCustomizable: boolean;
  allowPredefinedDesigns: boolean;
  allowCustomerUploads: boolean;
  maxDesignsPerProduct: number;
  defaultPrintProfile?: { id: string; name: string; printingMethod: string } | null;
  printZones: ApiPrintZoneConfig[];
  printSizes: ApiPrintSizeConfig[];
}> {
  const res = await apiRequest<{
    productId: string;
    isCustomizable: boolean;
    allowPredefinedDesigns: boolean;
    allowCustomerUploads: boolean;
    maxDesignsPerProduct: number;
    defaultPrintProfile?: { id: string; name: string; printingMethod: string } | null;
    printZones: ApiPrintZoneConfig[];
    printSizes: ApiPrintSizeConfig[];
  }>(`/products/${productId}/customization-config`);
  return res.data;
}

export async function fetchCompatibleDesigns(productId: string): Promise<ApiDesign[]> {
  const res = await apiRequest<ApiDesign[]>(`/products/${productId}/compatible-designs`);
  return res.data;
}

export async function fetchDesigns(params?: {
  category?: string;
  productId?: string;
  search?: string;
}): Promise<ApiDesign[]> {
  const sp = new URLSearchParams();
  sp.set('limit', '100');
  if (params?.category) sp.set('category', params.category);
  if (params?.productId) sp.set('productId', params.productId);
  if (params?.search) sp.set('search', params.search);
  const res = await apiRequest<ApiDesign[]>(`/designs?${sp.toString()}`);
  return Array.isArray(res.data) ? res.data : [];
}

export async function fetchDesignById(idOrSlug: string): Promise<ApiDesign> {
  const res = await apiRequest<ApiDesign>(`/designs/${encodeURIComponent(idOrSlug)}`);
  return res.data;
}

export async function calculateServerPrice(payload: {
  productId: string;
  variantId?: string;
  quantity: number;
  placements?: Array<{
    designId?: string;
    printZoneId: string;
    printSizeId: string;
    printProfileId?: string;
  }>;
  mode?: 'PREDEFINED_DESIGN' | 'CUSTOMER_UPLOAD';
  validateCompatibility?: boolean;
}): Promise<PricingCalculationResult> {
  const res = await apiRequest<PricingCalculationResult>('/pricing/calculate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}
