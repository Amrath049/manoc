import { apiRequest, getStoredTokens } from './api';
import { ServerOrder } from './commerce';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') || 'http://localhost:3000/api/v1';

const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1$/, '');

export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return url;
  if (url.startsWith('/api/')) return `${API_ORIGIN}${url}`;
  return url;
}

export interface UploadedCustomerAsset {
  id: string;
  category: string;
  visibility: string;
  uploadStatus: string;
  mimeType: string;
  size: number;
  originalFilename: string;
  publicUrl: string | null;
}

export async function uploadCustomerAsset(
  file: File,
  category: 'CUSTOMER_ARTWORK' | 'MESSAGE_ATTACHMENT',
): Promise<UploadedCustomerAsset> {
  const presign = await apiRequest<{
    assetId: string;
    storageProvider: string;
    uploadUrl: string;
    method: string;
    headers: Record<string, string>;
  }>('/uploads/presign', {
    method: 'POST',
    body: JSON.stringify({
      category,
      originalFilename: file.name,
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
    }),
  });

  const targetUrl = presign.data.uploadUrl.startsWith('/api/')
    ? `${API_ORIGIN}${presign.data.uploadUrl}`
    : presign.data.uploadUrl;

  const headers = new Headers(presign.data.headers);
  if (presign.data.storageProvider === 'LOCAL_DEV') {
    const tokens = getStoredTokens();
    if (tokens?.accessToken) {
      headers.set('Authorization', `Bearer ${tokens.accessToken}`);
    }
  }

  const putRes = await fetch(targetUrl, {
    method: presign.data.method || 'PUT',
    headers,
    body: file,
  });
  if (!putRes.ok) {
    throw new Error(`File upload failed (${putRes.status})`);
  }

  const confirmed = await apiRequest<UploadedCustomerAsset>('/uploads/confirm', {
    method: 'POST',
    body: JSON.stringify({ assetId: presign.data.assetId }),
  });

  return confirmed.data;
}

export async function getCustomerSignedAssetUrl(assetId: string): Promise<string> {
  const res = await apiRequest<{ url: string; expiresInSeconds: number | null }>(
    `/uploads/${assetId}/signed-url`,
  );
  return resolveMediaUrl(res.data.url);
}

export interface CustomerQuotationItem {
  id: string;
  label: string;
  quantity: number;
  unitPrice: string | number;
  totalPrice: string | number;
}

export interface CustomerQuotation {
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
  sentAt: string | null;
  acceptedAt: string | null;
  rejectedAt: string | null;
  items: CustomerQuotationItem[];
}

export interface CustomerMessage {
  id: string;
  conversationId: string;
  senderId: string;
  messageType: string;
  content: string;
  fileAssetId: string | null;
  createdAt: string;
  sender: { id: string; name: string; role: string };
  fileAsset: {
    id: string;
    originalFilename: string;
    mimeType: string;
    size: number;
  } | null;
}

export interface CustomerEnquirySummary {
  id: string;
  enquiryNumber: string;
  enquiryType: string;
  status: string;
  contactName: string;
  contactEmail: string;
  createdAt: string;
  items: Array<{
    id: string;
    quantity: number;
    product: { id: string; name: string; slug: string } | null;
  }>;
  quotations: Array<{
    id: string;
    quotationNumber: string;
    version: number;
    status: string;
    total: string | number;
    currency: string;
    validUntil: string | null;
  }>;
  conversation: { id: string; status: string; lastMessageAt: string | null } | null;
  orders: Array<{ id: string; orderNumber: string; status: string }>;
}

export interface CustomerEnquiryDetail {
  id: string;
  enquiryNumber: string;
  enquiryType: string;
  status: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  customerNotes: string | null;
  rightsConfirmed: boolean;
  createdAt: string;
  items: Array<{
    id: string;
    productId: string | null;
    variantId: string | null;
    quantity: number;
    selectedAttributesSnapshot: unknown;
    customizationSnapshot: unknown;
    requestedDetails: unknown;
    product: { id: string; name: string; slug: string } | null;
    variant: { id: string; sku: string } | null;
    placements: Array<{
      id: string;
      printZone: { id: string; name: string; side: string };
      printSize: { id: string; name: string; width: string | number; height: string | number; unit: string };
      artworkAsset: { id: string; originalFileAssetId: string; reviewStatus: string };
    }>;
  }>;
  artworkAssets: Array<{
    id: string;
    originalFileAssetId: string;
    reviewStatus: string;
    reviewNotes: string | null;
    originalFileAsset: {
      id: string;
      originalFilename: string;
      mimeType: string;
      size: number;
    };
  }>;
  quotations: CustomerQuotation[];
  conversation: {
    id: string;
    status: string;
    messages: CustomerMessage[];
  } | null;
  orders: Array<{ id: string; orderNumber: string; status: string; total: string | number }>;
}

export interface CreateEnquiryPayload {
  enquiryType: 'CUSTOM_DESIGN' | 'BULK' | 'GENERAL';
  contactName: string;
  contactEmail: string;
  contactPhone?: string;
  customerNotes?: string;
  rightsConfirmed?: boolean;
  initialMessage?: string;
  artworkAssets?: Array<{ originalFileAssetId: string }>;
  items?: Array<{
    productId?: string;
    variantId?: string;
    quantity: number;
    requestedDetails?: Record<string, unknown>;
    placements?: Array<{
      artworkFileAssetId: string;
      printZoneId: string;
      printSizeId: string;
      printProfileId?: string;
    }>;
  }>;
}

export function createEnquiryOnServer(payload: CreateEnquiryPayload) {
  return apiRequest<CustomerEnquiryDetail>('/enquiries', {
    method: 'POST',
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function fetchMyEnquiries(status?: string) {
  const qs = status && status !== 'ALL' ? `?status=${encodeURIComponent(status)}` : '';
  return apiRequest<{ items: CustomerEnquirySummary[]; meta: { total: number } }>(`/enquiries/my${qs}`).then(
    (r) => r.data,
  );
}

export function fetchEnquiryDetail(id: string) {
  return apiRequest<CustomerEnquiryDetail>(`/enquiries/${id}`).then((r) => r.data);
}

export function acceptQuotationOnServer(quotationId: string) {
  return apiRequest<CustomerQuotation>(`/quotations/${quotationId}/accept`, {
    method: 'POST',
    body: JSON.stringify({}),
  }).then((r) => r.data);
}

export function rejectQuotationOnServer(quotationId: string, reason?: string) {
  return apiRequest<CustomerQuotation>(`/quotations/${quotationId}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  }).then((r) => r.data);
}

export function convertQuotationToOrderOnServer(
  quotationId: string,
  payload: {
    addressId?: string;
    address?: {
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
    };
    paymentMethod?: 'COD';
    customerNotes?: string;
  },
  idempotencyKey: string,
) {
  return apiRequest<{ order: ServerOrder; replayed: boolean }>(
    `/orders/from-quotation/${quotationId}`,
    {
      method: 'POST',
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(payload),
    },
  ).then((r) => r.data);
}

export function fetchConversationMessages(conversationId: string, after?: string) {
  const qs = after ? `?after=${encodeURIComponent(after)}` : '';
  return apiRequest<{ messages: CustomerMessage[] }>(
    `/conversations/${conversationId}/messages${qs}`,
  ).then((r) => r.data);
}

export function sendConversationMessage(
  conversationId: string,
  content: string,
  fileAssetId?: string,
) {
  return apiRequest<CustomerMessage>(`/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content, ...(fileAssetId ? { fileAssetId } : {}) }),
  }).then((r) => r.data);
}
