import { createHash, createHmac } from 'crypto';

const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return createHmac('sha256', key).update(data).digest();
}

function getSigningKey(secretKey: string, dateStamp: string, region = 'auto', service = 's3'): Buffer {
  const kDate = hmacSha256(`AWS4${secretKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  return hmacSha256(kService, 'aws4_request');
}

function formatAmzDate(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

function encodeR2Path(path: string): string {
  return path
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

export interface R2Credentials {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
}

export function createR2PresignedUrl(
  creds: R2Credentials,
  method: 'PUT' | 'GET',
  objectKey: string,
  expiresInSeconds = 300,
): string {
  const host = `${creds.accountId}.r2.cloudflarestorage.com`;
  const { amzDate, dateStamp } = formatAmzDate(new Date());
  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;
  const canonicalUri = `/${encodeURIComponent(creds.bucketName)}/${encodeR2Path(objectKey)}`;

  const params = new URLSearchParams({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${creds.accessKeyId}/${credentialScope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expiresInSeconds),
    'X-Amz-SignedHeaders': 'host',
  });

  const sortedQuery = Array.from(params.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

  const canonicalHeaders = `host:${host}\n`;
  const canonicalRequest = [
    method,
    canonicalUri,
    sortedQuery,
    canonicalHeaders,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = getSigningKey(creds.secretAccessKey, dateStamp);
  const signature = createHmac('sha256', signingKey).update(stringToSign).digest('hex');

  return `https://${host}${canonicalUri}?${sortedQuery}&X-Amz-Signature=${signature}`;
}

async function signedR2Fetch(
  creds: R2Credentials,
  method: 'HEAD' | 'GET' | 'DELETE',
  objectKey: string,
  extraHeaders: Record<string, string> = {},
): Promise<Response> {
  const host = `${creds.accountId}.r2.cloudflarestorage.com`;
  const { amzDate, dateStamp } = formatAmzDate(new Date());
  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;
  const canonicalUri = `/${encodeURIComponent(creds.bucketName)}/${encodeR2Path(objectKey)}`;

  const headerPairs: Array<[string, string]> = [
    ['host', host] as [string, string],
    ['x-amz-content-sha256', EMPTY_SHA256] as [string, string],
    ['x-amz-date', amzDate] as [string, string],
    ...Object.entries(extraHeaders).map(([k, v]): [string, string] => [k.toLowerCase(), v.trim()]),
  ].sort(([a], [b]) => a.localeCompare(b));

  const canonicalHeaders = headerPairs.map(([k, v]) => `${k}:${v}\n`).join('');
  const signedHeaders = headerPairs.map(([k]) => k).join(';');

  const canonicalRequest = [
    method,
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    EMPTY_SHA256,
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = getSigningKey(creds.secretAccessKey, dateStamp);
  const signature = createHmac('sha256', signingKey).update(stringToSign).digest('hex');

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const fetchHeaders: Record<string, string> = {
    Host: host,
    'x-amz-content-sha256': EMPTY_SHA256,
    'x-amz-date': amzDate,
    Authorization: authorization,
    ...extraHeaders,
  };

  return fetch(`https://${host}${canonicalUri}`, {
    method,
    headers: fetchHeaders,
  });
}

export async function headR2Object(
  creds: R2Credentials,
  objectKey: string,
): Promise<{ exists: boolean; contentLength?: number; contentType?: string }> {
  const response = await signedR2Fetch(creds, 'HEAD', objectKey);
  if (!response.ok) {
    return { exists: false };
  }

  const lenHeader = response.headers.get('content-length');
  return {
    exists: true,
    contentLength: lenHeader ? parseInt(lenHeader, 10) : undefined,
    contentType: response.headers.get('content-type') ?? undefined,
  };
}

export async function readR2ObjectRange(
  creds: R2Credentials,
  objectKey: string,
  start = 0,
  end = 15,
): Promise<Buffer | null> {
  const response = await signedR2Fetch(creds, 'GET', objectKey, {
    Range: `bytes=${start}-${end}`,
  });
  if (!response.ok) {
    return null;
  }
  return Buffer.from(await response.arrayBuffer());
}

export async function deleteR2Object(creds: R2Credentials, objectKey: string): Promise<void> {
  await signedR2Fetch(creds, 'DELETE', objectKey).catch(() => undefined);
}
