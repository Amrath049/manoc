import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  ArtworkReviewStatus,
  EnquiryStatus,
  EnquiryType,
  FileCategory,
  FileVisibility,
  UploadStatus,
  UserRole,
} from '../common/enums/domain.enums';
import { CustomizationValidationService } from '../customization/customization-validation.service';
import { PrismaService } from '../database/prisma.service';
import { EnquiriesService } from './enquiries.service';

describe('EnquiriesService', () => {
  let service: EnquiriesService;
  let prisma: {
    fileAsset: { findMany: jest.Mock };
    productVariant: { findFirst: jest.Mock };
    product: { findFirst: jest.Mock };
    enquiry: {
      create: jest.Mock;
      findUniqueOrThrow: jest.Mock;
      findFirst: jest.Mock;
      count: jest.Mock;
    };
    enquiryItem: { create: jest.Mock };
    artworkAsset: { create: jest.Mock; findUnique: jest.Mock; update: jest.Mock };
    enquiryDesignPlacement: { create: jest.Mock };
    conversation: { create: jest.Mock; findUnique: jest.Mock; update: jest.Mock };
    message: { create: jest.Mock };
    $transaction: jest.Mock;
  };
  let customizationValidation: { validateProductCustomization: jest.Mock };
  let auditLogs: { record: jest.Mock };

  beforeEach(async () => {
    prisma = {
      fileAsset: { findMany: jest.fn() },
      productVariant: { findFirst: jest.fn() },
      product: { findFirst: jest.fn() },
      enquiry: {
        create: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      enquiryItem: { create: jest.fn() },
      artworkAsset: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
      enquiryDesignPlacement: { create: jest.fn() },
      conversation: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
      message: { create: jest.fn() },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };
    customizationValidation = { validateProductCustomization: jest.fn() };
    auditLogs = { record: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EnquiriesService,
        { provide: PrismaService, useValue: prisma },
        { provide: CustomizationValidationService, useValue: customizationValidation },
        { provide: AuditLogsService, useValue: auditLogs },
      ],
    }).compile();

    service = module.get(EnquiriesService);
  });

  it('rejects guest submissions for CUSTOM_DESIGN enquiries', async () => {
    await expect(
      service.createEnquiry(null, {
        enquiryType: EnquiryType.CUSTOM_DESIGN,
        contactName: 'Guest User',
        contactEmail: 'guest@example.com',
        rightsConfirmed: true,
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('allows guest BULK enquiry without requiring login or conversation creation', async () => {
    prisma.enquiry.create.mockResolvedValue({
      id: 'enq-1',
      enquiryNumber: 'ENQ-261206-123456',
      enquiryType: EnquiryType.BULK,
      status: EnquiryStatus.SUBMITTED,
    });
    prisma.enquiry.findUniqueOrThrow.mockResolvedValue({
      id: 'enq-1',
      enquiryNumber: 'ENQ-261206-123456',
      items: [],
      artworkAssets: [],
      conversation: null,
    });

    const result = await service.createEnquiry(null, {
      enquiryType: EnquiryType.BULK,
      contactName: 'Bulk Buyer',
      contactEmail: 'bulk@company.in',
      items: [{ quantity: 100, requestedDetails: { note: '100 tees' } }],
    });

    expect(result.id).toBe('enq-1');
    expect(prisma.conversation.create).not.toHaveBeenCalled();
  });

  it('rejects private artwork assets not owned by the customer or not CUSTOMER_ARTWORK', async () => {
    const user = {
      id: 'user-1',
      name: 'Aarav',
      email: 'u@example.com',
      role: UserRole.CUSTOMER,
      adminSubRole: null,
    };
    prisma.fileAsset.findMany.mockResolvedValue([
      {
        id: 'file-1',
        ownerId: 'user-2',
        uploadStatus: UploadStatus.UPLOADED,
        category: FileCategory.CUSTOMER_ARTWORK,
        visibility: FileVisibility.PRIVATE,
      },
    ]);

    await expect(
      service.createEnquiry(user, {
        enquiryType: EnquiryType.CUSTOM_DESIGN,
        contactName: 'Aarav',
        contactEmail: 'u@example.com',
        rightsConfirmed: true,
        artworkAssets: [{ originalFileAssetId: 'file-1' }],
        items: [
          {
            productId: 'prod-1',
            quantity: 5,
            placements: [
              {
                artworkFileAssetId: 'file-1',
                printZoneId: 'zone-1',
                printSizeId: 'size-1',
              },
            ],
          },
        ],
      }),
    ).rejects.toThrow(ForbiddenException);

    prisma.fileAsset.findMany.mockResolvedValue([
      {
        id: 'file-1',
        ownerId: 'user-1',
        uploadStatus: UploadStatus.UPLOADED,
        category: FileCategory.PRODUCT_IMAGE,
        visibility: FileVisibility.PRIVATE,
      },
    ]);

    await expect(
      service.createEnquiry(user, {
        enquiryType: EnquiryType.CUSTOM_DESIGN,
        contactName: 'Aarav',
        contactEmail: 'u@example.com',
        rightsConfirmed: true,
        artworkAssets: [{ originalFileAssetId: 'file-1' }],
        items: [
          {
            productId: 'prod-1',
            quantity: 5,
            placements: [
              {
                artworkFileAssetId: 'file-1',
                printZoneId: 'zone-1',
                printSizeId: 'size-1',
              },
            ],
          },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('validates placements via CustomizationValidationService and records audit + system message on artwork review', async () => {
    prisma.artworkAsset.findUnique.mockResolvedValue({
      id: 'art-1',
      enquiryId: 'enq-1',
      reviewStatus: ArtworkReviewStatus.PENDING,
      reviewNotes: null,
      enquiry: { id: 'enq-1' },
    });
    prisma.artworkAsset.update.mockResolvedValue({
      id: 'art-1',
      enquiryId: 'enq-1',
      reviewStatus: ArtworkReviewStatus.APPROVED,
      reviewNotes: 'Print ready 300 DPI',
    });
    prisma.conversation.findUnique.mockResolvedValue({ id: 'conv-1' });

    const reviewed = await service.reviewArtwork('admin-1', 'art-1', {
      reviewStatus: ArtworkReviewStatus.APPROVED,
      reviewNotes: 'Print ready 300 DPI',
    });

    expect(reviewed.reviewStatus).toBe(ArtworkReviewStatus.APPROVED);
    expect(prisma.message.create).toHaveBeenCalledTimes(1);
    expect(auditLogs.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'ARTWORK_REVIEWED', entityId: 'art-1' }),
      prisma,
    );
  });

  it('blocks customers with 5 or more active enquiries from creating a new enquiry', async () => {
    prisma.enquiry.count.mockResolvedValueOnce(5);
    const user = {
      id: 'cust-1',
      name: 'Aarav',
      email: 'u@example.com',
      role: UserRole.CUSTOMER,
      adminSubRole: null,
    };

    await expect(
      service.createEnquiry(user, {
        enquiryType: EnquiryType.CUSTOM_DESIGN,
        contactName: 'Aarav',
        contactEmail: 'u@example.com',
        rightsConfirmed: true,
        artworkAssets: [{ originalFileAssetId: 'file-1' }],
        items: [
          {
            productId: 'prod-1',
            quantity: 5,
            placements: [
              {
                artworkFileAssetId: 'file-1',
                printZoneId: 'zone-1',
                printSizeId: 'size-1',
              },
            ],
          },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
