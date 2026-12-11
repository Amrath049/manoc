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

export const MAX_ACTIVE_ENQUIRIES = 5;
export const MAX_CHAT_ATTACHMENTS = 10;
export const MAX_ARTWORK_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_CHAT_ATTACHMENT_BYTES = 2 * 1024 * 1024;
export const CUSTOMER_UPLOAD_ACCEPT =
  '.png,.jpg,.jpeg,.jfif,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf';

const ALLOWED_CUSTOMER_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);

const ALLOWED_EXT_BY_MIME: Record<string, string[]> = {
  'image/png': ['.png'],
  'image/jpeg': ['.jpg', '.jpeg', '.jfif'],
  'image/webp': ['.webp'],
  'application/pdf': ['.pdf'],
};

export const ACTIVE_ENQUIRY_STATUSES = new Set([
  'SUBMITTED',
  'UNDER_REVIEW',
  'NEEDS_INFORMATION',
  'QUOTATION_SENT',
  'ACCEPTED',
]);

export function countActiveEnquiries(summaries: Array<{ status: string }>): number {
  return summaries.filter((e) => ACTIVE_ENQUIRY_STATUSES.has(e.status)).length;
}

async function hasValidFileHeader(file: File, mime: string): Promise<boolean> {
  try {
    const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    if (mime === 'image/png') {
      return (
        bytes.length >= 8 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47
      );
    }
    if (mime === 'image/jpeg') {
      return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    }
    if (mime === 'image/webp') {
      const riff = String.fromCharCode(...bytes.slice(0, 4));
      const webp = String.fromCharCode(...bytes.slice(8, 12));
      return bytes.length >= 12 && riff === 'RIFF' && webp === 'WEBP';
    }
    if (mime === 'application/pdf') {
      return bytes.length >= 5 && String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-';
    }
    return false;
  } catch {
    return false;
  }
}

export async function validateCustomerUploadFile(
  file: File,
  category: 'CUSTOMER_ARTWORK' | 'MESSAGE_ATTACHMENT',
): Promise<string | null> {
  const maxBytes =
    category === 'MESSAGE_ATTACHMENT' ? MAX_CHAT_ATTACHMENT_BYTES : MAX_ARTWORK_UPLOAD_BYTES;
  const maxMb = Math.round(maxBytes / (1024 * 1024));
  const mime = (file.type || '').toLowerCase();

  if (!ALLOWED_CUSTOMER_MIMES.has(mime)) {
    return `"${file.name}" is not a supported format. Only PNG, JPG, WebP, or PDF files are allowed.`;
  }

  const lowerName = file.name.toLowerCase();
  const dotIdx = lowerName.lastIndexOf('.');
  const ext = dotIdx >= 0 ? lowerName.slice(dotIdx) : '';
  const expectedExts = ALLOWED_EXT_BY_MIME[mime] ?? [];
  if (ext && !expectedExts.includes(ext)) {
    return `"${file.name}" extension does not match its file type (${mime}).`;
  }

  if (file.size <= 0 || file.size > maxBytes) {
    return `"${file.name}" exceeds the ${maxMb} MB file size limit.`;
  }

  const validHeader = await hasValidFileHeader(file, mime);
  if (!validHeader) {
    return `"${file.name}" does not appear to be a valid ${mime === 'application/pdf' ? 'PDF' : 'image'} file.`;
  }

  return null;
}

export async function uploadCustomerAsset(
  file: File,
  category: 'CUSTOMER_ARTWORK' | 'MESSAGE_ATTACHMENT',
): Promise<UploadedCustomerAsset> {
  const validationError = await validateCustomerUploadFile(file, category);
  if (validationError) {
    throw new Error(validationError);
  }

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
      latitude?: number;
      longitude?: number;
      placeId?: string;
      formattedAddress?: string;
    };
    latitude?: number;
    longitude?: number;
    placeId?: string;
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
