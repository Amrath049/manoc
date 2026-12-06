import { apiRequest } from './api';

export interface AdminEnquirySummary {
  id: string;
  enquiryNumber: string;
  enquiryType: string;
  status: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  createdAt: string;
  assignedAdmin: { id: string; name: string } | null;
  items: Array<{ id: string; quantity: number; product: { name: string } | null }>;
  artworkAssets: Array<{ id: string; reviewStatus: string }>;
  quotations: Array<{
    id: string;
    quotationNumber: string;
    version: number;
    status: string;
    total: string | number;
  }>;
  conversation: { id: string; lastMessageAt: string | null } | null;
}

export interface AdminQuotationItem {
  id: string;
  productId: string | null;
  variantId: string | null;
  label: string;
  quantity: number;
  unitPrice: string | number;
  totalPrice: string | number;
}

export interface AdminQuotation {
  id: string;
  quotationNumber: string;
  version: number;
  status: string;
  subtotal: string | number;
  discount: string | number;
  tax: string | number;
  shippingCharge: string | number;
  total: string | number;
  currency: string;
  validUntil: string | null;
  customerNotes: string | null;
  adminNotes: string | null;
  sentAt: string | null;
  acceptedAt: string | null;
  rejectedAt: string | null;
  createdAt: string;
  items: AdminQuotationItem[];
}

export interface AdminMessage {
  id: string;
  conversationId: string;
  senderId: string;
  messageType: string;
  content: string;
  fileAssetId: string | null;
  readAt: string | null;
  createdAt: string;
  sender: { id: string; name: string; role: string };
  fileAsset: {
    id: string;
    originalFilename: string;
    mimeType: string;
    size: number;
  } | null;
}

export interface AdminEnquiryDetail extends Omit<AdminEnquirySummary, 'items' | 'artworkAssets' | 'quotations' | 'conversation'> {
  customerNotes: string | null;
  adminNotes: string | null;
  rightsConfirmed: boolean;
  customer: { id: string; name: string; email: string; phone: string | null } | null;
  items: Array<{
    id: string;
    productId: string | null;
    variantId: string | null;
    quantity: number;
    selectedAttributesSnapshot: unknown;
    customizationSnapshot: unknown;
    requestedDetails: unknown;
    product: { id: string; name: string; slug: string; skuPrefix: string } | null;
    variant: { id: string; sku: string; stockQuantity: number; reservedQuantity: number } | null;
    placements: Array<{
      id: string;
      posX: string | number;
      posY: string | number;
      width: string | number;
      height: string | number;
      rotation: string | number;
      scale: string | number;
      printZone: { id: string; name: string; side: string };
      printSize: { id: string; name: string; width: string | number; height: string | number; unit: string };
      printProfile: { id: string; name: string; printingMethod: string } | null;
      artworkAsset: { id: string; originalFileAssetId: string; reviewStatus: string };
    }>;
  }>;
  artworkAssets: Array<{
    id: string;
    originalFileAssetId: string;
    previewFileAssetId: string | null;
    reviewStatus: string;
    reviewNotes: string | null;
    originalFileAsset: {
      id: string;
      originalFilename: string;
      mimeType: string;
      size: number;
      visibility: string;
      createdAt: string;
    };
  }>;
  quotations: AdminQuotation[];
  conversation: {
    id: string;
    status: string;
    messages: AdminMessage[];
  } | null;
  orders: Array<{ id: string; orderNumber: string; status: string; total: string | number; createdAt: string }>;
}

export interface AdminConversationSummary {
  id: string;
  status: string;
  lastMessageAt: string | null;
  customer: { id: string; name: string; email: string };
  enquiry: { id: string; enquiryNumber: string; status: string; enquiryType: string } | null;
  order: { id: string; orderNumber: string; status: string } | null;
  lastMessage: AdminMessage | null;
  unreadCount: number;
}

export function fetchAdminEnquiries(params?: { status?: string; search?: string; page?: number; limit?: number }) {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.search) qs.set('search', params.search);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<{
    items: AdminEnquirySummary[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }>(`/admin/enquiries${suffix}`).then((r) => r.data);
}

export function fetchAdminEnquiryDetail(id: string) {
  return apiRequest<AdminEnquiryDetail>(`/admin/enquiries/${id}`).then((r) => r.data);
}

export function updateAdminEnquiryStatus(id: string, status: string, adminNotes?: string) {
  return apiRequest<AdminEnquiryDetail>(`/admin/enquiries/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, ...(adminNotes !== undefined ? { adminNotes } : {}) }),
  }).then((r) => r.data);
}

export function reviewAdminArtwork(
  artworkAssetId: string,
  reviewStatus: 'PENDING' | 'APPROVED' | 'REVISION_REQUESTED',
  reviewNotes?: string,
) {
  return apiRequest(`/admin/artwork/${artworkAssetId}/review`, {
    method: 'PATCH',
    body: JSON.stringify({ reviewStatus, reviewNotes }),
  }).then((r) => r.data);
}

export interface QuotationLinePayload {
  productId?: string;
  variantId?: string;
  label: string;
  quantity: number;
  unitPrice: number;
}

export function createDraftQuotation(
  enquiryId: string,
  payload: {
    items: QuotationLinePayload[];
    discount?: number;
    tax?: number;
    shippingCharge?: number;
    validUntil?: string;
    customerNotes?: string;
    adminNotes?: string;
  },
) {
  return apiRequest<AdminQuotation>(`/admin/enquiries/${enquiryId}/quotations`, {
    method: 'POST',
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function updateDraftQuotation(
  quotationId: string,
  payload: {
    items?: QuotationLinePayload[];
    discount?: number;
    tax?: number;
    shippingCharge?: number;
    validUntil?: string | null;
    customerNotes?: string | null;
    adminNotes?: string | null;
  },
) {
  return apiRequest<AdminQuotation>(`/admin/quotations/${quotationId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function sendAdminQuotation(quotationId: string) {
  return apiRequest<AdminQuotation>(`/admin/quotations/${quotationId}/send`, {
    method: 'POST',
    body: JSON.stringify({}),
  }).then((r) => r.data);
}

export function reviseAdminQuotation(
  quotationId: string,
  payload?: {
    items?: QuotationLinePayload[];
    discount?: number;
    tax?: number;
    shippingCharge?: number;
    validUntil?: string | null;
    customerNotes?: string | null;
    adminNotes?: string | null;
  },
) {
  return apiRequest<AdminQuotation>(`/admin/quotations/${quotationId}/revise`, {
    method: 'POST',
    body: JSON.stringify(payload ?? {}),
  }).then((r) => r.data);
}

export function fetchAdminConversations(search?: string) {
  const suffix = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
  return apiRequest<AdminConversationSummary[]>(`/admin/conversations${suffix}`).then((r) => r.data);
}

export function fetchAdminConversationMessages(conversationId: string, after?: string) {
  const suffix = after ? `?after=${encodeURIComponent(after)}` : '';
  return apiRequest<{
    conversation: {
      id: string;
      status: string;
      customer: { id: string; name: string; email: string };
      enquiry: { id: string; enquiryNumber: string; status: string; enquiryType: string } | null;
      order: { id: string; orderNumber: string; status: string } | null;
    };
    messages: AdminMessage[];
  }>(`/admin/conversations/${conversationId}/messages${suffix}`).then((r) => r.data);
}

export function sendAdminConversationMessage(
  conversationId: string,
  content: string,
  fileAssetId?: string,
) {
  return apiRequest<AdminMessage>(`/admin/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content, ...(fileAssetId ? { fileAssetId } : {}) }),
  }).then((r) => r.data);
}
