import { apiRequest } from './api';

export interface AdminDashboardResponse {
  kpis: {
    totalRevenue: number;
    totalOrders: number;
    pendingEnquiries: number;
    inProductionCount: number;
    lowStockCount: number;
    activeCustomers: number;
  };
  chartSeries: Array<{ date: string; revenue: number; orders: number }>;
  productionSummary: Record<string, number>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: string;
    paymentStatus: string;
    fulfillmentStatus: string;
    total: number;
    customerName: string;
    primaryItem: string;
    createdAt: string;
  }>;
  pendingEnquiries: Array<{
    id: string;
    enquiryNumber: string;
    enquiryType: string;
    status: string;
    contactName: string;
    createdAt: string;
    items: Array<{ quantity: number; product: { name: string } | null }>;
  }>;
  lowStockItems: Array<{
    id: string;
    sku: string;
    productName: string;
    availableStock: number;
    lowStockThreshold: number;
  }>;
}

export interface AdminOrderSummary {
  id: string;
  orderNumber: string;
  source: string;
  status: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  paymentMethod: string;
  currency: string;
  total: number;
  customer: { id: string; name: string; email: string; phone: string | null };
  itemCount: number;
  totalQuantity: number;
  primaryItemName: string;
  productionJob: { id: string; status: string; priority: string } | null;
  latestShipment: {
    id: string;
    status: string;
    courier: string;
    trackingNumber: string | null;
  } | null;
  createdAt: string;
}

export interface AdminOrderDetail {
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
  deliveryAddressSnapshot: Record<string, unknown>;
  deliveryLocationId?: string | null;
  deliveryLocationNameSnapshot?: string | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
  deliveryChargesSnapshot?: {
    deliveryLocationId?: string;
    deliveryLocationName?: string;
    defaultDeliveryCharge?: number;
    breakdown?: Array<{ label: string; amount: number; type: string; description?: string | null }>;
    totalDeliveryCharge?: number;
  } | null;
  customerNotes: string | null;
  createdAt: string;
  updatedAt: string;
  customer: { id: string; name: string; email: string; phone: string | null };
  enquiry: { id: string; enquiryNumber: string; enquiryType: string } | null;
  quotation: { id: string; quotationNumber: string; version: number } | null;
  internalNotes: Array<{ id: string; authorName: string; note: string; createdAt: string }>;
  items: Array<{
    id: string;
    productNameSnapshot: string;
    variantSkuSnapshot: string;
    selectedAttributesSnapshot: unknown;
    unitPrice: number;
    quantity: number;
    totalPrice: number;
    designSelectionsSnapshot: unknown;
    designPlacementsSnapshot: unknown;
  }>;
  statusHistory: Array<{
    id: string;
    previousStatus: string | null;
    newStatus: string;
    note: string | null;
    createdAt: string;
    changedByUser?: { id: string; name: string } | null;
  }>;
  payments: Array<{
    id: string;
    provider: string;
    method: string;
    status: string;
    amount: number;
    transactionReference: string | null;
    paidAt: string | null;
  }>;
  shipments: Array<{
    id: string;
    courier: string;
    trackingNumber: string | null;
    trackingUrl: string | null;
    status: string;
    codAmount: string | number;
    shippedAt: string | null;
    deliveredAt: string | null;
  }>;
  productionJob: {
    id: string;
    status: string;
    priority: string;
    assignedTo: { id: string; name: string; email: string } | null;
  } | null;
}

export interface AdminInventoryItem {
  id: string;
  sku: string;
  isActive: boolean;
  price: number;
  stockQuantity: number;
  reservedQuantity: number;
  availableStock: number;
  lowStockThreshold: number;
  lowStock: boolean;
  product: { id: string; name: string; slug: string; status: string };
  attributes: Array<{ attribute: string; value: string }>;
}

export interface AdminInventoryMovement {
  id: string;
  movementType: string;
  quantityDelta: number;
  reservedDelta: number;
  referenceType: string | null;
  note: string | null;
  createdAt: string;
  productVariant: { id: string; sku: string; product: { id: string; name: string } };
  createdByUser: { id: string; name: string; email: string } | null;
}

export interface AdminProductionJobSummary {
  id: string;
  orderId: string;
  status: string;
  priority: string;
  dueAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  notes: string | null;
  assignedTo: { id: string; name: string; email: string } | null;
  order: {
    id: string;
    orderNumber: string;
    source: string;
    status: string;
    fulfillmentStatus: string;
    createdAt: string;
    customer: { id: string; name: string; email: string };
    items: Array<{
      id: string;
      productNameSnapshot: string;
      variantSkuSnapshot: string;
      quantity: number;
      designPlacementsSnapshot: unknown;
    }>;
  };
}

export interface AdminProductionJobDetail extends AdminProductionJobSummary {
  checklist: Record<string, boolean> | null;
  order: AdminProductionJobSummary['order'] & {
    customer: { id: string; name: string; email: string; phone: string | null };
    items: Array<{
      id: string;
      productNameSnapshot: string;
      variantSkuSnapshot: string;
      quantity: number;
      designSelectionsSnapshot: unknown;
      printZonesSnapshot: unknown;
      designPlacementsSnapshot: unknown;
    }>;
    enquiry: {
      id: string;
      enquiryNumber: string;
      artworkAssets: Array<{
        id: string;
        originalFileAssetId: string;
        reviewStatus: string;
        originalFileAsset: { id: string; originalFilename: string; mimeType: string; size: number };
      }>;
    } | null;
    shipments: Array<{ id: string; courier: string; trackingNumber: string | null; status: string }>;
  };
}

export interface AdminShipmentItem {
  id: string;
  orderId: string;
  courier: string;
  trackingNumber: string | null;
  trackingUrl: string | null;
  status: string;
  codAmount: number;
  shippedAt: string | null;
  deliveredAt: string | null;
  notes: string | null;
  createdAt: string;
  order: {
    id: string;
    orderNumber: string;
    status: string;
    paymentStatus: string;
    paymentMethod: string;
    total: number;
    customer: { id: string; name: string; email: string; phone: string | null };
  };
}

export interface AdminCustomerSummary {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  createdAt: string;
  orderCount: number;
  enquiryCount: number;
  addressCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
}

export interface AdminTeamUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  adminSubRole: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface AdminQuotationRow {
  id: string;
  quotationNumber: string;
  enquiryId: string;
  version: number;
  status: string;
  total: string | number;
  currency: string;
  validUntil: string | null;
  createdAt: string;
  enquiry: {
    id: string;
    enquiryNumber: string;
    contactName: string;
    contactEmail: string;
    status: string;
  };
  createdByAdmin: { id: string; name: string };
}

export function fetchAdminDashboard() {
  return apiRequest<AdminDashboardResponse>('/admin/dashboard').then((r) => r.data);
}

export function fetchAdminOrders(params?: {
  status?: string;
  paymentStatus?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.paymentStatus) qs.set('paymentStatus', params.paymentStatus);
  if (params?.search) qs.set('search', params.search);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<{
    items: AdminOrderSummary[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }>(`/admin/orders${suffix}`).then((r) => r.data);
}

export function fetchAdminOrderDetail(id: string) {
  return apiRequest<AdminOrderDetail>(`/admin/orders/${id}`).then((r) => r.data);
}

export function updateAdminOrderStatus(
  id: string,
  payload: { status: string; fulfillmentStatus?: string; note?: string },
) {
  return apiRequest(`/admin/orders/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function updateAdminPaymentStatus(
  id: string,
  payload: { paymentStatus: string; transactionReference?: string; note?: string },
) {
  return apiRequest(`/admin/orders/${id}/payment-status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function addAdminOrderNote(id: string, note: string) {
  return apiRequest<{ internalNotes: AdminOrderDetail['internalNotes'] }>(
    `/admin/orders/${id}/notes`,
    {
      method: 'POST',
      body: JSON.stringify({ note }),
    },
  ).then((r) => r.data);
}

export function fetchAdminInventory(params?: {
  search?: string;
  lowStockOnly?: boolean;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.lowStockOnly) qs.set('lowStockOnly', 'true');
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<{
    items: AdminInventoryItem[];
    summary: {
      totalSkus: number;
      totalOnHand: number;
      totalReserved: number;
      lowStockCount: number;
    };
    meta: { total: number; page: number; limit: number };
  }>(`/admin/inventory${suffix}`).then((r) => r.data);
}

export function fetchInventoryMovements(params?: { productVariantId?: string; page?: number }) {
  const qs = new URLSearchParams();
  if (params?.productVariantId) qs.set('productVariantId', params.productVariantId);
  if (params?.page) qs.set('page', String(params.page));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<{ items: AdminInventoryMovement[]; meta: { total: number } }>(
    `/admin/inventory/movements${suffix}`,
  ).then((r) => r.data);
}

export function createInventoryAdjustment(payload: {
  productVariantId: string;
  movementType: 'STOCK_ADDITION' | 'STOCK_REDUCTION' | 'MANUAL_CORRECTION';
  quantityDelta: number;
  note: string;
}) {
  return apiRequest('/admin/inventory/adjustments', {
    method: 'POST',
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function fetchProductionJobs(params?: {
  status?: string;
  priority?: string;
  search?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.priority) qs.set('priority', params.priority);
  if (params?.search) qs.set('search', params.search);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<{
    items: AdminProductionJobSummary[];
    stageCounts: Record<string, number>;
    meta: { total: number };
  }>(`/admin/production${suffix}`).then((r) => r.data);
}

export function fetchProductionJobDetail(id: string) {
  return apiRequest<AdminProductionJobDetail>(`/admin/production/${id}`).then((r) => r.data);
}

export function updateProductionJob(
  id: string,
  payload: {
    status?: string;
    priority?: string;
    assignedToUserId?: string | null;
    checklist?: Record<string, boolean>;
    dueAt?: string | null;
    notes?: string | null;
  },
) {
  return apiRequest(`/admin/production/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function fetchAdminShipments(params?: { status?: string; search?: string }) {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.search) qs.set('search', params.search);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<{ items: AdminShipmentItem[]; meta: { total: number } }>(
    `/admin/shipments${suffix}`,
  ).then((r) => r.data);
}

export function createAdminShipment(payload: {
  orderId: string;
  courier: string;
  trackingNumber?: string;
  trackingUrl?: string;
  status?: string;
  codAmount?: number;
  notes?: string;
}) {
  return apiRequest('/admin/shipments', {
    method: 'POST',
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function updateAdminShipment(
  id: string,
  payload: {
    courier?: string;
    trackingNumber?: string | null;
    trackingUrl?: string | null;
    status?: string;
    notes?: string | null;
    markCodPaid?: boolean;
  },
) {
  return apiRequest(`/admin/shipments/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function fetchAdminQuotations(status?: string) {
  const suffix = status ? `?status=${encodeURIComponent(status)}` : '';
  return apiRequest<{ items: AdminQuotationRow[]; meta: { total: number } }>(
    `/admin/quotations${suffix}`,
  ).then((r) => r.data);
}

export function fetchAdminCustomers(search?: string) {
  const suffix = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
  return apiRequest<{ items: AdminCustomerSummary[]; meta: { total: number } }>(
    `/admin/customers${suffix}`,
  ).then((r) => r.data);
}

export function fetchAdminCustomerDetail(id: string) {
  return apiRequest<{
    id: string;
    name: string;
    email: string;
    phone: string | null;
    isActive: boolean;
    createdAt: string;
    addresses: Array<{
      id: string;
      label: string;
      city: string;
      state: string;
      postalCode: string;
      isDefault: boolean;
    }>;
    orders: Array<{
      id: string;
      orderNumber: string;
      status: string;
      paymentStatus: string;
      total: number;
      createdAt: string;
    }>;
    enquiries: Array<{
      id: string;
      enquiryNumber: string;
      enquiryType: string;
      status: string;
      createdAt: string;
    }>;
  }>(`/admin/customers/${id}`).then((r) => r.data);
}

export function updateAdminCustomerStatus(id: string, isActive: boolean) {
  return apiRequest(`/admin/customers/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  }).then((r) => r.data);
}

export function fetchAdminTeamUsers() {
  return apiRequest<AdminTeamUser[]>('/admin/users/admins').then((r) => r.data);
}

export function createAdminTeamUser(payload: {
  name: string;
  email: string;
  phone?: string;
  password: string;
  adminSubRole: string;
}) {
  return apiRequest<AdminTeamUser>('/admin/users/admins', {
    method: 'POST',
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function updateAdminTeamUser(
  id: string,
  payload: { adminSubRole?: string; isActive?: boolean },
) {
  return apiRequest<AdminTeamUser>(`/admin/users/admins/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export interface HomepageBannerSettings {
  announcementText: string;
  announcementRightText: string;
  heroEyebrow: string;
  heroHeadingLine1: string;
  heroHeadingItalic: string;
  heroSubtitle: string;
  heroCtaLabel: string;
  heroImageUrl: string;
  heroImageAssetId: string | null;
  heroBadgeText: string;
}

export function fetchAdminSettings() {
  return apiRequest<{
    general: Record<string, unknown>;
    shipping: Record<string, unknown>;
    cod: Record<string, unknown>;
    contact_details: Record<string, unknown>;
    tax: Record<string, unknown>;
    notifications: Record<string, unknown>;
    homepage_banner?: HomepageBannerSettings;
  }>('/admin/settings').then((r) => r.data);
}

export function updateAdminSettings(payload: Record<string, Record<string, unknown>>) {
  return apiRequest('/admin/settings', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export interface AdminAuditLogRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  beforeData: unknown;
  afterData: unknown;
  ipAddress: string | null;
  createdAt: string;
  actorUser: { id: string; name: string; email: string; role: string } | null;
}

export function fetchAdminAuditLogs(params?: {
  entityType?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.entityType) qs.set('entityType', params.entityType);
  if (params?.search) qs.set('search', params.search);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<{
    items: AdminAuditLogRow[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }>(`/admin/audit-logs${suffix}`).then((r) => r.data);
}
