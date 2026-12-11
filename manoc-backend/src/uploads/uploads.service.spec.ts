import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileCategory, UserRole } from '../common/enums/domain.enums';
import { UploadsService } from './uploads.service';

describe('UploadsService R2 credential routing & restrictions', () => {
  const prismaMock = {
    fileAsset: {
      create: jest.fn().mockResolvedValue({}),
      findUnique: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
      update: jest.fn(),
    },
    enquiry: {
      count: jest.fn().mockResolvedValue(0),
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prismaMock.fileAsset.count.mockResolvedValue(0);
    prismaMock.enquiry.count.mockResolvedValue(0);
  });

  function makeService(overrides: Record<string, string>) {
    const configMap: Record<string, string> = {
      nodeEnv: 'development',
      'r2.accountId': 'acc-test',
      'r2.accessKeyId': 'pub-key-123',
      'r2.secretAccessKey': 'pub-secret-123',
      'r2.bucketName': 'manoc-assets',
      'r2.privateBucketName': 'manoc-private',
      'r2.privateAccessKeyId': 'priv-key-999',
      'r2.privateSecretAccessKey': 'priv-secret-999',
      'r2.publicBaseUrl': 'https://assets.manoc.in',
      ...overrides,
    };
    const configService = {
      get: jest.fn((key: string) => configMap[key] ?? ''),
    } as unknown as ConfigService;

    return new UploadsService(prismaMock as never, configService);
  }

  it('uses dedicated private R2 keys for private categories when configured', async () => {
    const service = makeService({});
    const customer = {
      id: 'cust-1',
      email: 'c@example.com',
      name: 'Customer',
      role: UserRole.CUSTOMER,
      adminSubRole: null,
    };

    const result = await service.presign(customer, {
      category: FileCategory.CUSTOMER_ARTWORK,
      originalFilename: 'logo.png',
      mimeType: 'image/png',
      size: 1024,
    });

    const parsed = new URL(result.uploadUrl);
    expect(parsed.pathname).toContain('/manoc-private/private/customer-artwork/cust-1/');
    expect(parsed.searchParams.get('X-Amz-Credential')).toContain('priv-key-999/');
    expect(prismaMock.fileAsset.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ bucket: 'manoc-private', publicUrl: null }),
      }),
    );
  });

  it('uses public R2 keys for public categories even when private keys are configured', async () => {
    const service = makeService({});
    const admin = {
      id: 'admin-1',
      email: 'a@example.com',
      name: 'Admin',
      role: UserRole.ADMIN,
      adminSubRole: 'OWNER',
    };

    const result = await service.presign(admin, {
      category: FileCategory.PRODUCT_IMAGE,
      originalFilename: 'tee.png',
      mimeType: 'image/png',
      size: 1024,
    });

    const parsed = new URL(result.uploadUrl);
    expect(parsed.pathname).toContain('/manoc-assets/public/products/admin-1/');
    expect(parsed.searchParams.get('X-Amz-Credential')).toContain('pub-key-123/');
  });

  it('falls back to main R2 keys for private bucket when separate private keys are blank', async () => {
    const service = makeService({
      'r2.privateAccessKeyId': '',
      'r2.privateSecretAccessKey': '',
    });
    const customer = {
      id: 'cust-1',
      email: 'c@example.com',
      name: 'Customer',
      role: UserRole.CUSTOMER,
      adminSubRole: null,
    };

    const result = await service.presign(customer, {
      category: FileCategory.CUSTOMER_ARTWORK,
      originalFilename: 'logo.png',
      mimeType: 'image/png',
      size: 1024,
    });

    const parsed = new URL(result.uploadUrl);
    expect(parsed.pathname).toContain('/manoc-private/');
    expect(parsed.searchParams.get('X-Amz-Credential')).toContain('pub-key-123/');
  });

  it('rejects unsupported formats, mismatched extensions, oversized files, and >=5 active enquiries', async () => {
    const service = makeService({});
    const customer = {
      id: 'cust-1',
      email: 'c@example.com',
      name: 'Customer',
      role: UserRole.CUSTOMER,
      adminSubRole: null,
    };

    await expect(
      service.presign(customer, {
        category: FileCategory.CUSTOMER_ARTWORK,
        originalFilename: 'logo.svg',
        mimeType: 'image/svg+xml',
        size: 1024,
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.presign(customer, {
        category: FileCategory.MESSAGE_ATTACHMENT,
        originalFilename: 'photo.exe',
        mimeType: 'image/jpeg',
        size: 1024,
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.presign(customer, {
        category: FileCategory.MESSAGE_ATTACHMENT,
        originalFilename: 'scan.pdf',
        mimeType: 'application/pdf',
        size: 3 * 1024 * 1024,
      }),
    ).rejects.toThrow(BadRequestException);

    prismaMock.enquiry.count.mockResolvedValueOnce(5);
    await expect(
      service.presign(customer, {
        category: FileCategory.CUSTOMER_ARTWORK,
        originalFilename: 'design.png',
        mimeType: 'image/png',
        size: 512 * 1024,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('allows admin CATEGORY_IMAGE and BANNER_IMAGE uploads to public bucket', async () => {
    const service = makeService({});
    const admin = {
      id: 'admin-1',
      email: 'a@example.com',
      name: 'Admin',
      role: UserRole.ADMIN,
      adminSubRole: 'OWNER',
    };

    const catResult = await service.presign(admin, {
      category: FileCategory.CATEGORY_IMAGE,
      originalFilename: 'tshirts.webp',
      mimeType: 'image/webp',
      size: 2048,
    });
    expect(new URL(catResult.uploadUrl).pathname).toContain('/manoc-assets/public/categories/admin-1/');

    const bannerResult = await service.presign(admin, {
      category: FileCategory.BANNER_IMAGE,
      originalFilename: 'hero.jpg',
      mimeType: 'image/jpeg',
      size: 4096,
    });
    expect(new URL(bannerResult.uploadUrl).pathname).toContain('/manoc-assets/public/banners/admin-1/');
  });
});
