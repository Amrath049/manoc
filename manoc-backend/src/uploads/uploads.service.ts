import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'fs';
import { join } from 'path';
import {
  FileCategory,
  FileVisibility,
  UploadStatus,
  UserRole,
} from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { PrismaService } from '../database/prisma.service';
import { ConfirmUploadDto } from './dto/confirm-upload.dto';
import { PresignUploadDto } from './dto/presign-upload.dto';
import { createR2PresignedUrl, headR2Object, R2Credentials } from './r2-signer.util';

const CATEGORY_RULES: Record<
  FileCategory,
  {
    adminOnly: boolean;
    visibility: FileVisibility;
    maxBytes: number;
    allowedMimes: Set<string>;
    prefix: string;
  }
> = {
  [FileCategory.PRODUCT_IMAGE]: {
    adminOnly: true,
    visibility: FileVisibility.PUBLIC,
    maxBytes: 5 * 1024 * 1024,
    allowedMimes: new Set(['image/png', 'image/jpeg', 'image/webp']),
    prefix: 'public/products',
  },
  [FileCategory.DESIGN_ARTWORK]: {
    adminOnly: true,
    visibility: FileVisibility.PUBLIC,
    maxBytes: 15 * 1024 * 1024,
    allowedMimes: new Set([
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/svg+xml',
      'application/pdf',
    ]),
    prefix: 'public/designs',
  },
  [FileCategory.DESIGN_PREVIEW]: {
    adminOnly: true,
    visibility: FileVisibility.PUBLIC,
    maxBytes: 5 * 1024 * 1024,
    allowedMimes: new Set(['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
    prefix: 'public/design-previews',
  },
  [FileCategory.CUSTOMER_ARTWORK]: {
    adminOnly: false,
    visibility: FileVisibility.PRIVATE,
    maxBytes: 15 * 1024 * 1024,
    allowedMimes: new Set([
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/svg+xml',
      'application/pdf',
    ]),
    prefix: 'private/customer-artwork',
  },
  [FileCategory.CUSTOMIZATION_PREVIEW]: {
    adminOnly: false,
    visibility: FileVisibility.PRIVATE,
    maxBytes: 5 * 1024 * 1024,
    allowedMimes: new Set(['image/png', 'image/jpeg', 'image/webp']),
    prefix: 'private/customization-previews',
  },
  [FileCategory.MESSAGE_ATTACHMENT]: {
    adminOnly: false,
    visibility: FileVisibility.PRIVATE,
    maxBytes: 15 * 1024 * 1024,
    allowedMimes: new Set([
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/svg+xml',
      'application/pdf',
    ]),
    prefix: 'private/message-attachments',
  },
};

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'application/pdf': 'pdf',
};

@Injectable()
export class UploadsService {
  private readonly localDir = join(process.cwd(), '.local-uploads');

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  private getR2Config(
    visibilityOrBucket?: string,
  ): (R2Credentials & { publicBaseUrl: string }) | null {
    const accountId = (this.configService.get<string>('r2.accountId') ?? '').trim();
    const publicAccessKeyId = (this.configService.get<string>('r2.accessKeyId') ?? '').trim();
    const publicSecretAccessKey = (
      this.configService.get<string>('r2.secretAccessKey') ?? ''
    ).trim();
    const privateAccessKeyId = (
      this.configService.get<string>('r2.privateAccessKeyId') ?? ''
    ).trim();
    const privateSecretAccessKey = (
      this.configService.get<string>('r2.privateSecretAccessKey') ?? ''
    ).trim();
    const publicBucket = (this.configService.get<string>('r2.bucketName') ?? '').trim();
    const privateBucket = (this.configService.get<string>('r2.privateBucketName') ?? '').trim();
    const publicBaseUrl = (this.configService.get<string>('r2.publicBaseUrl') ?? '')
      .trim()
      .replace(/\/+$/, '');

    const isPrivateTarget =
      visibilityOrBucket === FileVisibility.PRIVATE ||
      Boolean(privateBucket && visibilityOrBucket === privateBucket);

    const bucketName = isPrivateTarget
      ? privateBucket || publicBucket
      : visibilityOrBucket && visibilityOrBucket !== FileVisibility.PUBLIC
        ? visibilityOrBucket
        : publicBucket;

    const usePrivateCredentials =
      isPrivateTarget && Boolean(privateAccessKeyId) && Boolean(privateSecretAccessKey);
    const accessKeyId = usePrivateCredentials ? privateAccessKeyId : publicAccessKeyId;
    const secretAccessKey = usePrivateCredentials
      ? privateSecretAccessKey
      : publicSecretAccessKey;

    if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
      return null;
    }

    return { accountId, accessKeyId, secretAccessKey, bucketName, publicBaseUrl };
  }

  private isProduction(): boolean {
    return this.configService.get<string>('nodeEnv') === 'production';
  }

  async presign(user: AuthenticatedUser, dto: PresignUploadDto) {
    const rule = CATEGORY_RULES[dto.category];
    if (!rule) {
      throw new BadRequestException('Unsupported upload category');
    }
    if (rule.adminOnly && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only administrators can upload assets of this category');
    }

    const mime = dto.mimeType.trim().toLowerCase();
    if (!rule.allowedMimes.has(mime)) {
      throw new BadRequestException(`Unsupported MIME type "${mime}" for ${dto.category}`);
    }
    if (dto.size > rule.maxBytes) {
      throw new BadRequestException(
        `File exceeds maximum allowed size of ${Math.round(rule.maxBytes / (1024 * 1024))} MB`,
      );
    }

    const ext = MIME_TO_EXT[mime] ?? 'bin';
    const assetId = randomUUID();
    const objectKey = `${rule.prefix}/${user.id}/${assetId}.${ext}`;
    const r2 = this.getR2Config(rule.visibility);

    if (!r2 && this.isProduction()) {
      throw new ServiceUnavailableException('Cloudflare R2 credentials are not configured');
    }

    const bucket = r2 ? r2.bucketName : 'local-dev';
    const storageProvider = r2 ? 'CLOUDFLARE_R2' : 'LOCAL_DEV';
    const publicUrl =
      rule.visibility === FileVisibility.PUBLIC
        ? r2 && r2.publicBaseUrl
          ? `${r2.publicBaseUrl}/${objectKey}`
          : `/api/v1/uploads/local/${assetId}`
        : null;

    await this.prisma.fileAsset.create({
      data: {
        id: assetId,
        ownerId: user.id,
        storageProvider,
        bucket,
        objectKey,
        originalFilename: dto.originalFilename.trim(),
        mimeType: mime,
        size: dto.size,
        category: dto.category,
        visibility: rule.visibility,
        uploadStatus: UploadStatus.PENDING,
        publicUrl,
      },
    });

    const expiresInSeconds = 300;
    const uploadUrl = r2
      ? createR2PresignedUrl(r2, 'PUT', objectKey, expiresInSeconds)
      : `/api/v1/uploads/local/${assetId}`;

    return {
      assetId,
      storageProvider,
      uploadUrl,
      method: 'PUT',
      headers: { 'Content-Type': mime },
      expiresInSeconds,
      publicUrl,
    };
  }

  async confirm(user: AuthenticatedUser, dto: ConfirmUploadDto) {
    const asset = await this.prisma.fileAsset.findUnique({
      where: { id: dto.assetId },
    });
    if (!asset) {
      throw new NotFoundException('File asset not found');
    }
    if (asset.ownerId !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('You do not own this upload asset');
    }

    if (asset.storageProvider === 'CLOUDFLARE_R2') {
      const r2 = this.getR2Config(asset.bucket);
      if (!r2) {
        throw new ServiceUnavailableException('Cloudflare R2 credentials are not configured');
      }
      const head = await headR2Object(r2, asset.objectKey);
      if (!head.exists) {
        throw new BadRequestException('Uploaded object was not found in Cloudflare R2');
      }
    } else {
      const localPath = join(this.localDir, asset.id);
      if (!existsSync(localPath)) {
        throw new BadRequestException('Uploaded file was not found in local dev storage');
      }
      const stats = statSync(localPath);
      if (stats.size <= 0) {
        throw new BadRequestException('Uploaded file is empty');
      }
    }

    return this.prisma.fileAsset.update({
      where: { id: asset.id },
      data: { uploadStatus: UploadStatus.UPLOADED },
      select: {
        id: true,
        category: true,
        visibility: true,
        uploadStatus: true,
        mimeType: true,
        size: true,
        originalFilename: true,
        publicUrl: true,
        createdAt: true,
      },
    });
  }

  async getSignedUrl(user: AuthenticatedUser, assetId: string) {
    const asset = await this.prisma.fileAsset.findUnique({
      where: { id: assetId },
    });
    if (!asset || asset.uploadStatus !== UploadStatus.UPLOADED) {
      throw new NotFoundException('Asset not found');
    }

    if (
      asset.visibility !== FileVisibility.PUBLIC &&
      asset.ownerId !== user.id &&
      user.role !== UserRole.ADMIN
    ) {
      throw new ForbiddenException('Access to this private asset is denied');
    }

    if (asset.visibility === FileVisibility.PUBLIC && asset.publicUrl) {
      return { url: asset.publicUrl, expiresInSeconds: null };
    }

    if (asset.storageProvider === 'CLOUDFLARE_R2') {
      const r2 = this.getR2Config(asset.bucket);
      if (!r2) {
        throw new ServiceUnavailableException('Cloudflare R2 credentials are not configured');
      }
      const url = createR2PresignedUrl(r2, 'GET', asset.objectKey, 300);
      return { url, expiresInSeconds: 300 };
    }

    return {
      url: `/api/v1/uploads/local/${asset.id}`,
      expiresInSeconds: 300,
    };
  }

  async saveLocalDevUpload(user: AuthenticatedUser, assetId: string, body: Buffer): Promise<void> {
    if (this.isProduction()) {
      throw new ForbiddenException('Local dev uploads are disabled in production');
    }
    const asset = await this.prisma.fileAsset.findUnique({ where: { id: assetId } });
    if (!asset || asset.storageProvider !== 'LOCAL_DEV') {
      throw new NotFoundException('Local upload asset not found');
    }
    if (asset.ownerId !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('You do not own this upload asset');
    }
    if (!body || body.length === 0) {
      throw new BadRequestException('File body cannot be empty');
    }

    mkdirSync(this.localDir, { recursive: true });
    writeFileSync(join(this.localDir, asset.id), body);
  }

  async readLocalDevUpload(assetId: string): Promise<{ buffer: Buffer; mimeType: string }> {
    if (this.isProduction()) {
      throw new ForbiddenException('Local dev uploads are disabled in production');
    }
    const asset = await this.prisma.fileAsset.findUnique({ where: { id: assetId } });
    if (!asset || asset.storageProvider !== 'LOCAL_DEV') {
      throw new NotFoundException('Asset not found');
    }
    const filePath = join(this.localDir, asset.id);
    if (!existsSync(filePath)) {
      throw new NotFoundException('File missing from local dev storage');
    }
    return {
      buffer: readFileSync(filePath),
      mimeType: asset.mimeType,
    };
  }
}
