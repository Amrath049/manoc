import { createR2PresignedUrl } from './r2-signer.util';

describe('Cloudflare R2 Presigner', () => {
  it('generates an S3v4 presigned PUT URL targeting the R2 account endpoint', () => {
    const url = createR2PresignedUrl(
      {
        accountId: 'acc123',
        accessKeyId: 'key123',
        secretAccessKey: 'secret456',
        bucketName: 'manoc-assets',
      },
      'PUT',
      'public/products/user-1/file-1.png',
      300,
    );

    const parsed = new URL(url);
    expect(parsed.hostname).toBe('acc123.r2.cloudflarestorage.com');
    expect(parsed.pathname).toBe('/manoc-assets/public/products/user-1/file-1.png');
    expect(parsed.searchParams.get('X-Amz-Algorithm')).toBe('AWS4-HMAC-SHA256');
    expect(parsed.searchParams.get('X-Amz-Expires')).toBe('300');
    expect(parsed.searchParams.get('X-Amz-Credential')).toContain('key123/');
    expect(parsed.searchParams.get('X-Amz-Credential')).toContain('/auto/s3/aws4_request');
    expect(parsed.searchParams.get('X-Amz-Signature')).toMatch(/^[a-f0-9]{64}$/);
  });
});
