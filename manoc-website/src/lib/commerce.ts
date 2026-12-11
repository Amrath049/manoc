import { apiRequest } from './api';

export interface SavedAddressRecord {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  email: string | null;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  latitude?: number | null;
  longitude?: number | null;
  placeId?: string | null;
  formattedAddress?: string | null;
  deliveryLocationId?: string | null;
  isDefault: boolean;
}

export interface ServerCartPlacement {
  id: string;
  designId: string;
  designName: string;
  designSlug: string;
  designArtworkUrl: string | null;
  printZoneId: string;
  printZoneName: string;
  printSizeId: string;
  printSizeName: string;
  printProfileId: string | null;
  posX: number;
  posY: number;
  width: number;
  height: number;
  rotation: number;
  scale: number;
}

export interface ServerCartItem {
  id: string;
  productId: string;
  variantId: string;
  productName: string;
  productSlug: string;
  sku: string;
  primaryImage: string | null;
  selectedAttributes: Array<{ attribute: string; slug: string; value: string }>;
  quantity: number;
  availableStock: number;
  isAvailable: boolean;
  isCustomized: boolean;
  customizationType: string;
  unitPrice: number;
  lineTotal: number;
  breakdown?: Array<{
    label: string;
    type: string;
    amount: number;
    isDiscount: boolean;
  }>;
  placements: ServerCartPlacement[];
}

export interface ServerCart {
  id: string;
  currency: string;
  items: ServerCartItem[];
  itemCount: number;
  subtotal: number;
  discountTotal: number;
  shippingCharge: number;
  freeShippingThreshold: number;
  total: number;
  warnings: string[];
  hasUnavailableItems: boolean;
  skippedItems?: Array<{ productId: string; variantId: string; reason: string }>;
}

export interface ServerOrderItem {
  id: string;
  productId: string | null;
  variantId: string | null;
  productSlug?: string | null;
  imageUrl?: string | null;
  productNameSnapshot: string;
  productSkuSnapshot: string;
  variantSkuSnapshot: string;
  selectedAttributesSnapshot: Array<{ attribute: string; slug: string; value: string }>;
  unitPrice: number;
  quantity: number;
  totalPrice: number;
  designSelectionsSnapshot?: Array<{ designId: string; name: string; slug: string }> | null;
  designPlacementsSnapshot?: Array<{
    designId: string;
    designName: string;
    printZoneId: string;
    printZoneName: string;
    printSizeId: string;
    printSizeName: string;
  }> | null;
  priceBreakdownSnapshot?: unknown;
}

export interface ServerOrder {
  id: string;
  orderNumber: string;
  source: string;
  status: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  paymentMethod: string;
  currency: string;
  subtotal: number;
  discount: number;
  tax: number;
  shippingCharge: number;
  total: number;
  canCancel?: boolean;
  deliveryAddressSnapshot: {
    fullName: string;
    phone: string;
    email: string;
    addressLine1: string;
    addressLine2?: string | null;
    landmark?: string | null;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    latitude?: number | null;
    longitude?: number | null;
    placeId?: string | null;
    formattedAddress?: string | null;
    deliveryLocationId?: string | null;
    deliveryLocationName?: string | null;
  };
  deliveryLocationId?: string | null;
  deliveryLocationNameSnapshot?: string | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
  deliveryChargesSnapshot?: {
    deliveryLocationId?: string;
    deliveryLocationName?: string;
    defaultDeliveryCharge?: number;
    breakdown?: Array<{
      label: string;
      amount: number;
      type: string;
      description?: string | null;
    }>;
    totalDeliveryCharge?: number;
  } | null;
  customerNotes?: string | null;
  createdAt: string;
  updatedAt?: string;
  items: ServerOrderItem[];
  statusHistory?: Array<{
    id: string;
    previousStatus: string | null;
    newStatus: string;
    note: string | null;
    createdAt: string;
  }>;
  payments?: Array<{
    id: string;
    provider: string;
    method: string;
    status: string;
    amount: number;
  }>;
  shipments?: Array<{
    id: string;
    trackingNumber: string | null;
    courier: string;
    trackingUrl: string | null;
    status: string;
    shippedAt: string | null;
    deliveredAt: string | null;
  }>;
  productionJob?: { id: string; status: string; updatedAt: string } | null;
  replayed?: boolean;
}

export interface CheckoutValidationResult {
  valid: boolean;
  currency: string;
  paymentMethod: string;
  subtotal: number;
  discount: number;
  tax: number;
  shippingCharge: number;
  total: number;
  codEligible: boolean;
  codMaxOrderValue: number;
  addressSnapshot: ServerOrder['deliveryAddressSnapshot'];
  deliveryArea?: {
    id: string;
    name: string;
    defaultDeliveryCharge: number;
    breakdown: Array<{
      label: string;
      amount: number;
      type: 'DEFAULT' | 'CUSTOM';
      description: string | null;
    }>;
    totalDeliveryCharge: number;
  };
}

export interface DeliveryAvailabilityResult {
  deliverable: boolean;
  message: string;
  deliveryLocation: {
    id: string;
    name: string;
    defaultDeliveryCharge: number;
    breakdown: Array<{
      label: string;
      amount: number;
      type: 'DEFAULT' | 'CUSTOM';
      description: string | null;
    }>;
    totalDeliveryCharge: number;
  } | null;
}

export interface ActiveDeliveryLocationSummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  center: { lat: number; lng: number };
  boundaryGeoJson: { type: 'Polygon'; coordinates: number[][][] };
  defaultDeliveryCharge: number;
  totalDeliveryCharge: number;
}

export async function fetchActiveDeliveryLocations(): Promise<ActiveDeliveryLocationSummary[]> {
  const res = await apiRequest<ActiveDeliveryLocationSummary[]>('/delivery-locations/active');
  return Array.isArray(res.data) ? res.data : [];
}

export async function checkDeliveryAvailability(
  latitude: number,
  longitude: number,
): Promise<DeliveryAvailabilityResult> {
  const res = await apiRequest<DeliveryAvailabilityResult>('/delivery-locations/check', {
    method: 'POST',
    body: JSON.stringify({ latitude, longitude }),
  });
  return res.data;
}

// Addresses
export async function fetchMyAddresses(): Promise<SavedAddressRecord[]> {
  const res = await apiRequest<SavedAddressRecord[]>('/users/me/addresses');
  return res.data;
}

export async function createMyAddress(payload: {
  label?: string;
  fullName: string;
  phone: string;
  email?: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  placeId?: string;
  formattedAddress?: string;
  isDefault?: boolean;
}): Promise<SavedAddressRecord> {
  const res = await apiRequest<SavedAddressRecord>('/users/me/addresses', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateMyAddress(
  id: string,
  payload: Partial<Parameters<typeof createMyAddress>[0]>,
): Promise<SavedAddressRecord> {
  const res = await apiRequest<SavedAddressRecord>(`/users/me/addresses/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function deleteMyAddress(id: string): Promise<void> {
  await apiRequest(`/users/me/addresses/${id}`, { method: 'DELETE' });
}

// Cart
export async function fetchServerCart(): Promise<ServerCart> {
  const res = await apiRequest<ServerCart>('/cart');
  return res.data;
}

export interface AddServerCartItemInput {
  productId: string;
  variantId: string;
  quantity: number;
  placements?: Array<{
    designId: string;
    printZoneId: string;
    printSizeId: string;
    printProfileId?: string;
  }>;
}

export async function addServerCartItem(payload: AddServerCartItemInput): Promise<ServerCart> {
  const res = await apiRequest<ServerCart>('/cart/items', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateServerCartItem(id: string, quantity: number): Promise<ServerCart> {
  const res = await apiRequest<ServerCart>(`/cart/items/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  });
  return res.data;
}

export async function removeServerCartItem(id: string): Promise<ServerCart> {
  const res = await apiRequest<ServerCart>(`/cart/items/${id}`, { method: 'DELETE' });
  return res.data;
}

export async function syncGuestCartToServer(
  items: AddServerCartItemInput[],
): Promise<ServerCart> {
  const res = await apiRequest<ServerCart>('/cart/sync', {
    method: 'POST',
    body: JSON.stringify({ items }),
  });
  return res.data;
}

// Checkout
export interface CheckoutAddressPayload {
  fullName: string;
  phone: string;
  email: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  placeId?: string;
  formattedAddress?: string;
  deliveryLocationId?: string;
}

export async function validateCheckoutOnServer(payload: {
  addressId?: string;
  address?: CheckoutAddressPayload;
  latitude?: number;
  longitude?: number;
  placeId?: string;
  paymentMethod?: 'COD';
  customerNotes?: string;
}): Promise<CheckoutValidationResult> {
  const res = await apiRequest<CheckoutValidationResult>('/checkout/validate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function placeCodOrderOnServer(
  payload: {
    addressId?: string;
    address?: CheckoutAddressPayload;
    latitude?: number;
    longitude?: number;
    placeId?: string;
    paymentMethod?: 'COD';
    customerNotes?: string;
  },
  idempotencyKey: string,
): Promise<ServerOrder> {
  const res = await apiRequest<ServerOrder>('/checkout', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify(payload),
  });
  return res.data;
}

// Customer Orders
export async function fetchMyOrders(params?: {
  page?: number;
  limit?: number;
  status?: string;
}): Promise<{ items: ServerOrder[]; meta?: { page: number; total: number; totalPages: number } }> {
  const sp = new URLSearchParams();
  if (params?.page) sp.set('page', String(params.page));
  if (params?.limit) sp.set('limit', String(params.limit));
  if (params?.status) sp.set('status', params.status);
  const res = await apiRequest<ServerOrder[]>(`/orders/my?${sp.toString()}`);
  return {
    items: Array.isArray(res.data) ? res.data : [],
    meta: res.meta as { page: number; total: number; totalPages: number } | undefined,
  };
}

export async function fetchOrderByNumber(orderNumber: string): Promise<ServerOrder> {
  const res = await apiRequest<ServerOrder>(`/orders/${encodeURIComponent(orderNumber)}`);
  return res.data;
}

export async function cancelCustomerOrder(orderId: string, reason?: string): Promise<ServerOrder> {
  const res = await apiRequest<ServerOrder>(`/orders/${orderId}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
  return res.data;
}
