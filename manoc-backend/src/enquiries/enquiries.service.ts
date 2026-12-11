import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  ACTIVE_ENQUIRY_STATUSES,
  EnquiryStatus,
  EnquiryType,
  FileCategory,
  FileVisibility,
  MAX_ACTIVE_ENQUIRIES_PER_CUSTOMER,
  MessageType,
  ProductStatus,
  QuotationStatus,
  UploadStatus,
  UserRole,
} from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { generateReferenceNumber } from '../common/utils/order.util';
import { CustomizationValidationService } from '../customization/customization-validation.service';
import { PrismaService } from '../database/prisma.service';
import {
  AdminEnquiryQueryDto,
  AssignEnquiryDto,
  CreateEnquiryArtworkDto,
  CreateEnquiryDto,
  CreateEnquiryItemDto,
  CustomerEnquiryQueryDto,
  ReviewArtworkDto,
  UpdateEnquiryStatusDto,
} from './dto/enquiry.dto';

interface ValidatedArtworkFile {
  originalFileAssetId: string;
  previewFileAssetId: string | null;
}

interface PreparedEnquiryItem {
  productId: string | null;
  variantId: string | null;
  quantity: number;
  selectedAttributesSnapshot: Prisma.InputJsonValue | typeof Prisma.JsonNull;
  customizationSnapshot: Prisma.InputJsonValue | typeof Prisma.JsonNull;
  requestedDetails: Prisma.InputJsonValue | typeof Prisma.JsonNull;
  placements: Array<{
    artworkFileAssetId: string;
    printZoneId: string;
    printSizeId: string;
    printProfileId: string | null;
    posX: number;
    posY: number;
    width: number;
    height: number;
    rotation: number;
    scale: number;
    layerOrder: number;
    unit: string;
  }>;
}

const ADMIN_ENQUIRY_DETAIL_INCLUDE = {
  customer: { select: { id: true, name: true, email: true, phone: true } },
  assignedAdmin: { select: { id: true, name: true, email: true } },
  items: {
    include: {
      product: { select: { id: true, name: true, slug: true, skuPrefix: true } },
      variant: { select: { id: true, sku: true, stockQuantity: true, reservedQuantity: true } },
      placements: {
        orderBy: { layerOrder: 'asc' as const },
        include: {
          printZone: { select: { id: true, name: true, slug: true, side: true } },
          printSize: { select: { id: true, name: true, slug: true, width: true, height: true, unit: true } },
          printProfile: { select: { id: true, name: true, printingMethod: true } },
          artworkAsset: {
            select: {
              id: true,
              originalFileAssetId: true,
              reviewStatus: true,
            },
          },
        },
      },
    },
  },
  artworkAssets: {
    orderBy: { createdAt: 'asc' as const },
    include: {
      originalFileAsset: {
        select: { id: true, originalFilename: true, mimeType: true, size: true, visibility: true, createdAt: true },
      },
      previewFileAsset: {
        select: { id: true, originalFilename: true, mimeType: true, size: true, visibility: true, createdAt: true },
      },
    },
  },
  quotations: {
    orderBy: { version: 'desc' as const },
    include: {
      items: true,
      createdByAdmin: { select: { id: true, name: true, email: true } },
    },
  },
  conversation: {
    include: {
      messages: {
        orderBy: { createdAt: 'asc' as const },
        include: {
          sender: { select: { id: true, name: true, role: true } },
          fileAsset: {
            select: { id: true, originalFilename: true, mimeType: true, size: true, visibility: true },
          },
        },
      },
    },
  },
  orders: {
    select: { id: true, orderNumber: true, status: true, total: true, createdAt: true },
  },
} satisfies Prisma.EnquiryInclude;

@Injectable()
export class EnquiriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly customizationValidation: CustomizationValidationService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  private async validateArtworkUploads(
    userId: string,
    artworkDtos: CreateEnquiryArtworkDto[],
    placementFileIds: string[],
  ): Promise<ValidatedArtworkFile[]> {
    const mergedMap = new Map<string, string | null>();
    for (const art of artworkDtos) {
      mergedMap.set(art.originalFileAssetId, art.previewFileAssetId ?? null);
    }
    for (const fid of placementFileIds) {
      if (!mergedMap.has(fid)) {
        mergedMap.set(fid, null);
      }
    }

    const originalIds = Array.from(mergedMap.keys());
    const previewIds = Array.from(mergedMap.values()).filter((id): id is string => Boolean(id));
    const allIds = Array.from(new Set([...originalIds, ...previewIds]));
    if (allIds.length === 0) return [];

    const files = await this.prisma.fileAsset.findMany({
      where: { id: { in: allIds } },
      select: {
        id: true,
        ownerId: true,
        uploadStatus: true,
        category: true,
        visibility: true,
      },
    });
    const byId = new Map(files.map((f) => [f.id, f]));

    for (const origId of originalIds) {
      const file = byId.get(origId);
      if (!file || file.ownerId !== userId) {
        throw new ForbiddenException('Artwork file asset does not belong to your account');
      }
      if (file.uploadStatus !== UploadStatus.UPLOADED) {
        throw new BadRequestException('Artwork upload must be confirmed before submitting an enquiry');
      }
      if (file.category !== FileCategory.CUSTOMER_ARTWORK || file.visibility !== FileVisibility.PRIVATE) {
        throw new BadRequestException('Artwork uploads must use private CUSTOMER_ARTWORK file assets');
      }
    }

    for (const prevId of previewIds) {
      const file = byId.get(prevId);
      if (!file || file.ownerId !== userId || file.uploadStatus !== UploadStatus.UPLOADED) {
        throw new BadRequestException('Preview file asset is invalid or not confirmed');
      }
    }

    return Array.from(mergedMap.entries()).map(([originalFileAssetId, previewFileAssetId]) => ({
      originalFileAssetId,
      previewFileAssetId,
    }));
  }

  private async prepareEnquiryItems(
    enquiryType: EnquiryType,
    itemDtos: CreateEnquiryItemDto[],
  ): Promise<PreparedEnquiryItem[]> {
    const prepared: PreparedEnquiryItem[] = [];

    for (const item of itemDtos) {
      const placementDtos = item.placements ?? [];

      if (enquiryType === EnquiryType.CUSTOM_DESIGN) {
        if (!item.productId || placementDtos.length === 0) {
          throw new BadRequestException(
            'Custom design enquiry items must include a productId and at least one placement',
          );
        }

        const validation = await this.customizationValidation.validateProductCustomization({
          productId: item.productId,
          variantId: item.variantId,
          mode: 'CUSTOMER_UPLOAD',
          placements: placementDtos.map((p) => ({
            printZoneId: p.printZoneId,
            printSizeId: p.printSizeId,
            printProfileId: p.printProfileId,
            posX: p.posX,
            posY: p.posY,
            width: p.width,
            height: p.height,
            rotation: p.rotation,
            scale: p.scale,
          })),
        });

        const variantSnapshot = item.variantId
          ? await this.loadVariantSnapshot(item.productId, item.variantId)
          : Prisma.JsonNull;

        prepared.push({
          productId: item.productId,
          variantId: item.variantId ?? null,
          quantity: item.quantity,
          selectedAttributesSnapshot: variantSnapshot,
          customizationSnapshot: {
            productName: validation.product.name,
            placements: validation.validatedPlacements.map((vp, idx) => ({
              printZoneId: vp.printZone.id,
              printZoneName: vp.printZone.name,
              side: vp.printZone.side,
              printSizeId: vp.printSize.id,
              printSizeName: vp.printSize.name,
              width: vp.width,
              height: vp.height,
              posX: vp.posX,
              posY: vp.posY,
              rotation: vp.rotation,
              scale: vp.scale,
              layerOrder: placementDtos[idx]?.layerOrder ?? idx,
            })),
          } as unknown as Prisma.InputJsonValue,
          requestedDetails: item.requestedDetails
            ? (item.requestedDetails as unknown as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          placements: validation.validatedPlacements.map((vp, idx) => ({
            artworkFileAssetId: placementDtos[idx].artworkFileAssetId,
            printZoneId: vp.printZone.id,
            printSizeId: vp.printSize.id,
            printProfileId: vp.printProfile?.id ?? null,
            posX: vp.posX,
            posY: vp.posY,
            width: vp.width,
            height: vp.height,
            rotation: vp.rotation,
            scale: vp.scale,
            layerOrder: placementDtos[idx].layerOrder ?? idx,
            unit: 'PERCENT',
          })),
        });
        continue;
      }

      let selectedAttributesSnapshot: Prisma.InputJsonValue | typeof Prisma.JsonNull = Prisma.JsonNull;
      if (item.productId) {
        const product = await this.prisma.product.findFirst({
          where: { id: item.productId, status: ProductStatus.ACTIVE, deletedAt: null },
          select: { id: true },
        });
        if (!product) {
          throw new NotFoundException('Referenced product not found or inactive');
        }
        if (item.variantId) {
          selectedAttributesSnapshot = await this.loadVariantSnapshot(item.productId, item.variantId);
        }
      }

      prepared.push({
        productId: item.productId ?? null,
        variantId: item.variantId ?? null,
        quantity: item.quantity,
        selectedAttributesSnapshot,
        customizationSnapshot: Prisma.JsonNull,
        requestedDetails: item.requestedDetails
          ? (item.requestedDetails as unknown as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        placements: [],
      });
    }

    return prepared;
  }

  private async loadVariantSnapshot(
    productId: string,
    variantId: string,
  ): Promise<Prisma.InputJsonValue> {
    const variant = await this.prisma.productVariant.findFirst({
      where: { id: variantId, productId, isActive: true },
      include: {
        attributeValues: {
          include: {
            attributeValue: {
              include: { attribute: { select: { name: true, slug: true } } },
            },
          },
        },
      },
    });
    if (!variant) {
      throw new BadRequestException('Selected product variant is unavailable');
    }

    return {
      sku: variant.sku,
      attributes: variant.attributeValues.map((av) => ({
        attribute: av.attributeValue.attribute.name,
        slug: av.attributeValue.attribute.slug,
        value: av.attributeValue.value,
      })),
    } as unknown as Prisma.InputJsonValue;
  }

  async createEnquiry(user: AuthenticatedUser | null, dto: CreateEnquiryDto) {
    const itemDtos = dto.items ?? [];
    const artworkDtos = dto.artworkAssets ?? [];
    const placementFileIds = itemDtos.flatMap((it) =>
      (it.placements ?? []).map((p) => p.artworkFileAssetId),
    );
    const hasArtwork = artworkDtos.length > 0 || placementFileIds.length > 0;

    if (user && user.role !== UserRole.ADMIN) {
      const activeEnquiries = await this.prisma.enquiry.count({
        where: {
          customerId: user.id,
          status: { in: ACTIVE_ENQUIRY_STATUSES },
        },
      });
      if (activeEnquiries >= MAX_ACTIVE_ENQUIRIES_PER_CUSTOMER) {
        throw new BadRequestException(
          `You have reached the maximum of ${MAX_ACTIVE_ENQUIRIES_PER_CUSTOMER} active enquiries. Complete, cancel, or wait for resolution on an existing enquiry before submitting a new one.`,
        );
      }
    }

    if (dto.enquiryType === EnquiryType.CUSTOM_DESIGN || hasArtwork) {
      if (!user) {
        throw new UnauthorizedException('Please log in to submit custom artwork enquiries');
      }
      if (!dto.rightsConfirmed) {
        throw new BadRequestException(
          'You must confirm ownership or printing rights for uploaded artwork',
        );
      }
    }

    if (dto.enquiryType === EnquiryType.CUSTOM_DESIGN) {
      if (!hasArtwork) {
        throw new BadRequestException('Custom design enquiries require at least one artwork upload');
      }
      if (itemDtos.length === 0) {
        throw new BadRequestException('Custom design enquiries require at least one customized item');
      }
    }

    const validatedArtworks = user && hasArtwork
      ? await this.validateArtworkUploads(user.id, artworkDtos, placementFileIds)
      : [];

    const preparedItems = await this.prepareEnquiryItems(dto.enquiryType, itemDtos);
    const enquiryNumber = generateReferenceNumber('ENQ');

    const created = await this.prisma.$transaction(async (tx) => {
      const enquiry = await tx.enquiry.create({
        data: {
          enquiryNumber,
          customerId: user?.id ?? null,
          enquiryType: dto.enquiryType,
          status: EnquiryStatus.SUBMITTED,
          contactName: dto.contactName.trim(),
          contactEmail: dto.contactEmail.trim().toLowerCase(),
          contactPhone: dto.contactPhone?.trim() ?? null,
          customerNotes: dto.customerNotes?.trim() ?? null,
          rightsConfirmed: Boolean(dto.rightsConfirmed),
        },
      });

      const artworkByFileId = new Map<string, string>();
      for (const art of validatedArtworks) {
        const asset = await tx.artworkAsset.create({
          data: {
            enquiryId: enquiry.id,
            originalFileAssetId: art.originalFileAssetId,
            previewFileAssetId: art.previewFileAssetId,
          },
        });
        artworkByFileId.set(art.originalFileAssetId, asset.id);
      }

      for (const item of preparedItems) {
        const createdItem = await tx.enquiryItem.create({
          data: {
            enquiryId: enquiry.id,
            productId: item.productId,
            variantId: item.variantId,
            quantity: item.quantity,
            selectedAttributesSnapshot: item.selectedAttributesSnapshot,
            customizationSnapshot: item.customizationSnapshot,
            requestedDetails: item.requestedDetails,
          },
        });

        for (const p of item.placements) {
          const artworkAssetId = artworkByFileId.get(p.artworkFileAssetId);
          if (!artworkAssetId) {
            throw new BadRequestException('Placement references an unregistered artwork asset');
          }
          await tx.enquiryDesignPlacement.create({
            data: {
              enquiryItemId: createdItem.id,
              artworkAssetId,
              printZoneId: p.printZoneId,
              printSizeId: p.printSizeId,
              printProfileId: p.printProfileId,
              posX: p.posX,
              posY: p.posY,
              width: p.width,
              height: p.height,
              rotation: p.rotation,
              scale: p.scale,
              layerOrder: p.layerOrder,
              unit: p.unit,
            },
          });
        }
      }

      if (user) {
        const initialContent =
          dto.initialMessage?.trim() ||
          dto.customerNotes?.trim() ||
          `Enquiry ${enquiryNumber} submitted (${dto.enquiryType}).`;

        await tx.conversation.create({
          data: {
            customerId: user.id,
            enquiryId: enquiry.id,
            lastMessageAt: new Date(),
            messages: {
              create: {
                senderId: user.id,
                messageType: dto.initialMessage?.trim() || dto.customerNotes?.trim()
                  ? MessageType.TEXT
                  : MessageType.SYSTEM,
                content: initialContent,
              },
            },
          },
        });
      }

      if (user) {
        await this.auditLogs.record(
          {
            actorUserId: user.id,
            action: 'ENQUIRY_CREATED',
            entityType: 'Enquiry',
            entityId: enquiry.id,
            afterData: {
              enquiryNumber,
              enquiryType: dto.enquiryType,
              itemCount: preparedItems.length,
              artworkCount: validatedArtworks.length,
            },
          },
          tx,
        );
      }

      return tx.enquiry.findUniqueOrThrow({
        where: { id: enquiry.id },
        include: {
          items: { include: { placements: true } },
          artworkAssets: true,
          conversation: { select: { id: true, status: true, lastMessageAt: true } },
        },
      });
    });

    return created;
  }

  async listCustomerEnquiries(userId: string, query: CustomerEnquiryQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.EnquiryWhereInput = {
      customerId: userId,
      ...(query.status ? { status: query.status } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.enquiry.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          items: {
            include: {
              product: { select: { id: true, name: true, slug: true } },
            },
          },
          artworkAssets: {
            select: { id: true, originalFileAssetId: true, reviewStatus: true },
          },
          quotations: {
            where: { status: { not: QuotationStatus.DRAFT } },
            orderBy: { version: 'desc' },
            take: 1,
            select: {
              id: true,
              quotationNumber: true,
              version: true,
              status: true,
              total: true,
              currency: true,
              validUntil: true,
            },
          },
          conversation: {
            select: { id: true, status: true, lastMessageAt: true },
          },
          orders: {
            select: { id: true, orderNumber: true, status: true },
          },
        },
      }),
      this.prisma.enquiry.count({ where }),
    ]);

    return { items, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async getCustomerEnquiry(userId: string, enquiryId: string) {
    const enquiry = await this.prisma.enquiry.findFirst({
      where: { id: enquiryId, customerId: userId },
      include: {
        ...ADMIN_ENQUIRY_DETAIL_INCLUDE,
        quotations: {
          where: { status: { not: QuotationStatus.DRAFT } },
          orderBy: { version: 'desc' },
          include: { items: true },
        },
      },
    });

    if (!enquiry) {
      throw new NotFoundException('Enquiry not found');
    }

    const { adminNotes: _hiddenNotes, ...safeEnquiry } = enquiry;
    return safeEnquiry;
  }

  async listAdminEnquiries(query: AdminEnquiryQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();

    const where: Prisma.EnquiryWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.enquiryType ? { enquiryType: query.enquiryType } : {}),
      ...(query.assignedAdminId ? { assignedAdminId: query.assignedAdminId } : {}),
      ...(search
        ? {
            OR: [
              { enquiryNumber: { contains: search, mode: 'insensitive' } },
              { contactName: { contains: search, mode: 'insensitive' } },
              { contactEmail: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.enquiry.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          customer: { select: { id: true, name: true, email: true } },
          assignedAdmin: { select: { id: true, name: true } },
          items: { select: { id: true, quantity: true, product: { select: { name: true } } } },
          artworkAssets: { select: { id: true, reviewStatus: true } },
          quotations: {
            orderBy: { version: 'desc' },
            take: 1,
            select: { id: true, quotationNumber: true, version: true, status: true, total: true },
          },
          conversation: { select: { id: true, lastMessageAt: true } },
        },
      }),
      this.prisma.enquiry.count({ where }),
    ]);

    return { items, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async getAdminEnquiry(enquiryId: string) {
    const enquiry = await this.prisma.enquiry.findUnique({
      where: { id: enquiryId },
      include: ADMIN_ENQUIRY_DETAIL_INCLUDE,
    });
    if (!enquiry) {
      throw new NotFoundException('Enquiry not found');
    }
    return enquiry;
  }

  async updateStatus(adminUserId: string, enquiryId: string, dto: UpdateEnquiryStatusDto) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.enquiry.findUnique({ where: { id: enquiryId } });
      if (!existing) {
        throw new NotFoundException('Enquiry not found');
      }

      const updated = await tx.enquiry.update({
        where: { id: enquiryId },
        data: {
          status: dto.status,
          ...(dto.adminNotes !== undefined ? { adminNotes: dto.adminNotes.trim() || null } : {}),
        },
      });

      const conversation = await tx.conversation.findUnique({ where: { enquiryId } });
      if (conversation && existing.status !== dto.status) {
        await tx.message.create({
          data: {
            conversationId: conversation.id,
            senderId: adminUserId,
            messageType: MessageType.SYSTEM,
            content: `Enquiry status updated to ${dto.status.replace(/_/g, ' ')}.`,
          },
        });
        await tx.conversation.update({
          where: { id: conversation.id },
          data: { lastMessageAt: new Date() },
        });
      }

      await this.auditLogs.record(
        {
          actorUserId: adminUserId,
          action: 'ENQUIRY_STATUS_UPDATED',
          entityType: 'Enquiry',
          entityId: enquiryId,
          beforeData: { status: existing.status, adminNotes: existing.adminNotes },
          afterData: { status: updated.status, adminNotes: updated.adminNotes },
        },
        tx,
      );

      return updated;
    });
  }

  async assignAdmin(adminUserId: string, enquiryId: string, dto: AssignEnquiryDto) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.enquiry.findUnique({ where: { id: enquiryId } });
      if (!existing) {
        throw new NotFoundException('Enquiry not found');
      }

      if (dto.assignedAdminId) {
        const assignee = await tx.user.findUnique({
          where: { id: dto.assignedAdminId },
          select: { id: true, role: true },
        });
        if (!assignee || assignee.role !== UserRole.ADMIN) {
          throw new BadRequestException('Assigned user must be an active ADMIN');
        }
      }

      const updated = await tx.enquiry.update({
        where: { id: enquiryId },
        data: { assignedAdminId: dto.assignedAdminId },
        include: { assignedAdmin: { select: { id: true, name: true, email: true } } },
      });

      await this.auditLogs.record(
        {
          actorUserId: adminUserId,
          action: 'ENQUIRY_ASSIGNED',
          entityType: 'Enquiry',
          entityId: enquiryId,
          beforeData: { assignedAdminId: existing.assignedAdminId },
          afterData: { assignedAdminId: updated.assignedAdminId },
        },
        tx,
      );

      return updated;
    });
  }

  async reviewArtwork(adminUserId: string, artworkAssetId: string, dto: ReviewArtworkDto) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.artworkAsset.findUnique({
        where: { id: artworkAssetId },
        include: { enquiry: { select: { id: true } } },
      });
      if (!existing) {
        throw new NotFoundException('Artwork asset not found');
      }

      const updated = await tx.artworkAsset.update({
        where: { id: artworkAssetId },
        data: {
          reviewStatus: dto.reviewStatus,
          reviewNotes: dto.reviewNotes?.trim() || null,
        },
      });

      const conversation = await tx.conversation.findUnique({
        where: { enquiryId: existing.enquiryId },
      });
      if (conversation) {
        await tx.message.create({
          data: {
            conversationId: conversation.id,
            senderId: adminUserId,
            messageType: MessageType.SYSTEM,
            content: dto.reviewNotes?.trim()
              ? `Artwork marked ${dto.reviewStatus.replace(/_/g, ' ')}: ${dto.reviewNotes.trim()}`
              : `Artwork marked ${dto.reviewStatus.replace(/_/g, ' ')}.`,
          },
        });
        await tx.conversation.update({
          where: { id: conversation.id },
          data: { lastMessageAt: new Date() },
        });
      }

      await this.auditLogs.record(
        {
          actorUserId: adminUserId,
          action: 'ARTWORK_REVIEWED',
          entityType: 'ArtworkAsset',
          entityId: artworkAssetId,
          beforeData: { reviewStatus: existing.reviewStatus, reviewNotes: existing.reviewNotes },
          afterData: { reviewStatus: updated.reviewStatus, reviewNotes: updated.reviewNotes },
        },
        tx,
      );

      return updated;
    });
  }
}
