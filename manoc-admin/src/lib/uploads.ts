import { apiRequest, getStoredTokens } from './api';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') || 'http://localhost:3000/api/v1';

const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1$/, '');

export type UploadCategory =
  | 'PRODUCT_IMAGE'
  | 'DESIGN_ARTWORK'
  | 'DESIGN_PREVIEW'
  | 'CATEGORY_IMAGE'
  | 'BANNER_IMAGE'
  | 'CUSTOMER_ARTWORK'
  | 'CUSTOMIZATION_PREVIEW'
  | 'MESSAGE_ATTACHMENT';

export interface UploadedAsset {
  id: string;
  category: string;
  visibility: string;
  uploadStatus: string;
  mimeType: string;
  size: number;
  originalFilename: string;
  publicUrl: string | null;
}

export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return url;
  if (url.startsWith('/api/')) return `${API_ORIGIN}${url}`;
  return url;
}

export async function uploadFileToStorage(
  file: File,
  category: UploadCategory,
): Promise<UploadedAsset> {
  const presign = await apiRequest<{
    assetId: string;
    storageProvider: string;
    uploadUrl: string;
    method: string;
    headers: Record<string, string>;
    publicUrl: string | null;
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

  const uploadHeaders = new Headers(presign.data.headers);
  if (presign.data.storageProvider === 'LOCAL_DEV') {
    const tokens = getStoredTokens();
    if (tokens?.accessToken) {
      uploadHeaders.set('Authorization', `Bearer ${tokens.accessToken}`);
    }
  }

  const putResponse = await fetch(targetUrl, {
    method: presign.data.method || 'PUT',
    headers: uploadHeaders,
    body: file,
  });

  if (!putResponse.ok) {
    throw new Error(`Storage upload failed (${putResponse.status})`);
  }

  const confirmed = await apiRequest<UploadedAsset>('/uploads/confirm', {
    method: 'POST',
    body: JSON.stringify({ assetId: presign.data.assetId }),
  });

  return confirmed.data;
}

export async function getSignedAssetUrl(assetId: string): Promise<string> {
  const response = await apiRequest<{ url: string; expiresInSeconds: number | null }>(
    `/uploads/${assetId}/signed-url`,
  );
  return resolveMediaUrl(response.data.url);
}
