import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { OrderStatus, UserRole } from '../common/enums/domain.enums';
import { hashPassword } from '../common/utils/hash.util';
import { PrismaService } from '../database/prisma.service';
import { DeliveryLocationsService } from '../delivery-locations/delivery-locations.service';
import { CreateAddressDto, UpdateAddressDto } from './dto/address.dto';
import {
  AdminCustomerQueryDto,
  CreateAdminUserDto,
  UpdateAdminUserDto,
  UpdateCustomerStatusDto,
} from './dto/admin-user.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

export interface DeliveryAddressSnapshot {
  fullName: string;
  phone: string;
  email: string;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  latitude?: number | null;
  longitude?: number | null;
  placeId?: string | null;
  formattedAddress?: string | null;
}

export interface SafeUserResponse {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  adminSubRole: string | null;
  isActive: boolean;
  newsletterOptIn: boolean;
  updatesOptIn: boolean;
  createdAt: Date;
}

const safeUserSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  adminSubRole: true,
  isActive: true,
  newsletterOptIn: true,
  updatesOptIn: true,
  createdAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    @Optional() private readonly deliveryLocationsService?: DeliveryLocationsService,
  ) {}

  async findSafeById(id: string): Promise<SafeUserResponse> {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: safeUserSelect,
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<SafeUserResponse> {
    const existing = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
        ...(dto.newsletterOptIn !== undefined ? { newsletterOptIn: dto.newsletterOptIn } : {}),
        ...(dto.updatesOptIn !== undefined ? { updatesOptIn: dto.updatesOptIn } : {}),
      },
      select: safeUserSelect,
    });
  }

  async listAddresses(userId: string) {
    return this.prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }],
    });
  }

  async createAddress(userId: string, dto: CreateAddressDto) {
    const resolvedLocation =
      typeof dto.latitude === 'number' && typeof dto.longitude === 'number' && this.deliveryLocationsService
        ? await this.deliveryLocationsService.resolveByCoordinates(dto.latitude, dto.longitude)
        : null;

    return this.prisma.$transaction(async (tx) => {
      const existingCount = await tx.address.count({ where: { userId } });
      const makeDefault = dto.isDefault === true || existingCount === 0;

      if (makeDefault) {
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.create({
        data: {
          userId,
          label: dto.label?.trim() || 'Home',
          fullName: dto.fullName.trim(),
          phone: dto.phone.trim(),
          email: dto.email?.trim().toLowerCase() ?? null,
          addressLine1: dto.addressLine1.trim(),
          addressLine2: dto.addressLine2?.trim() ?? null,
          landmark: dto.landmark?.trim() ?? null,
          city: dto.city.trim(),
          state: dto.state.trim(),
          postalCode: dto.postalCode.trim(),
          country: dto.country?.trim() || 'India',
          latitude: dto.latitude ?? null,
          longitude: dto.longitude ?? null,
          placeId: dto.placeId?.trim() || null,
          formattedAddress: dto.formattedAddress?.trim() || null,
          deliveryLocationId: resolvedLocation?.deliveryLocationId ?? null,
          isDefault: makeDefault,
        },
      });
    });
  }

  async updateAddress(userId: string, addressId: string, dto: UpdateAddressDto) {
    const existingRecord = await this.prisma.address.findFirst({
      where: { id: addressId, userId },
    });
    if (!existingRecord) {
      throw new NotFoundException('Address not found');
    }

    const nextLat = dto.latitude !== undefined ? dto.latitude : existingRecord.latitude;
    const nextLng = dto.longitude !== undefined ? dto.longitude : existingRecord.longitude;
    const coordsUpdated = dto.latitude !== undefined || dto.longitude !== undefined;
    const resolvedLocation =
      coordsUpdated && typeof nextLat === 'number' && typeof nextLng === 'number' && this.deliveryLocationsService
        ? await this.deliveryLocationsService.resolveByCoordinates(nextLat, nextLng)
        : undefined;

    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault === true) {
        await tx.address.updateMany({
          where: { userId, isDefault: true, id: { not: addressId } },
          data: { isDefault: false },
        });
      }

      return tx.address.update({
        where: { id: addressId },
        data: {
          ...(dto.label !== undefined ? { label: dto.label.trim() || 'Home' } : {}),
          ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
          ...(dto.email !== undefined ? { email: dto.email.trim().toLowerCase() } : {}),
          ...(dto.addressLine1 !== undefined ? { addressLine1: dto.addressLine1.trim() } : {}),
          ...(dto.addressLine2 !== undefined ? { addressLine2: dto.addressLine2.trim() } : {}),
          ...(dto.landmark !== undefined ? { landmark: dto.landmark.trim() } : {}),
          ...(dto.city !== undefined ? { city: dto.city.trim() } : {}),
          ...(dto.state !== undefined ? { state: dto.state.trim() } : {}),
          ...(dto.postalCode !== undefined ? { postalCode: dto.postalCode.trim() } : {}),
          ...(dto.country !== undefined ? { country: dto.country.trim() || 'India' } : {}),
          ...(dto.latitude !== undefined ? { latitude: dto.latitude } : {}),
          ...(dto.longitude !== undefined ? { longitude: dto.longitude } : {}),
          ...(dto.placeId !== undefined ? { placeId: dto.placeId?.trim() || null } : {}),
          ...(dto.formattedAddress !== undefined
            ? { formattedAddress: dto.formattedAddress?.trim() || null }
            : {}),
          ...(resolvedLocation !== undefined
            ? { deliveryLocationId: resolvedLocation?.deliveryLocationId ?? null }
            : {}),
          ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
        },
      });
    });
  }

  async deleteAddress(userId: string, addressId: string) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.address.findFirst({
        where: { id: addressId, userId },
      });
      if (!existing) {
        throw new NotFoundException('Address not found');
      }

      await tx.address.delete({ where: { id: addressId } });

      if (existing.isDefault) {
        const nextDefault = await tx.address.findFirst({
          where: { userId },
          orderBy: { updatedAt: 'desc' },
        });
        if (nextDefault) {
          await tx.address.update({
            where: { id: nextDefault.id },
            data: { isDefault: true },
          });
        }
      }

      return { deleted: true, id: addressId };
    });
  }

  async resolveDeliveryAddressSnapshot(
    userId: string,
    addressId?: string,
    inlineAddress?: {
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
    },
  ): Promise<DeliveryAddressSnapshot> {
    if (addressId) {
      const saved = await this.prisma.address.findFirst({
        where: { id: addressId, userId },
      });
      if (!saved) {
        throw new NotFoundException('Selected delivery address was not found');
      }
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { email: true },
      });
      return {
        fullName: saved.fullName,
        phone: saved.phone,
        email: saved.email || inlineAddress?.email || user?.email || '',
        addressLine1: saved.addressLine1,
        addressLine2: saved.addressLine2,
        landmark: saved.landmark,
        city: saved.city,
        state: saved.state,
        postalCode: saved.postalCode,
        country: saved.country,
        latitude: inlineAddress?.latitude ?? saved.latitude ?? null,
        longitude: inlineAddress?.longitude ?? saved.longitude ?? null,
        placeId: inlineAddress?.placeId ?? saved.placeId ?? null,
        formattedAddress: inlineAddress?.formattedAddress ?? saved.formattedAddress ?? null,
      };
    }

    if (!inlineAddress) {
      throw new BadRequestException('Provide either addressId or a complete delivery address');
    }

    return {
      fullName: inlineAddress.fullName.trim(),
      phone: inlineAddress.phone.trim(),
      email: inlineAddress.email.trim().toLowerCase(),
      addressLine1: inlineAddress.addressLine1.trim(),
      addressLine2: inlineAddress.addressLine2?.trim() ?? null,
      landmark: inlineAddress.landmark?.trim() ?? null,
      city: inlineAddress.city.trim(),
      state: inlineAddress.state.trim(),
      postalCode: inlineAddress.postalCode.trim(),
      country: inlineAddress.country?.trim() || 'India',
      latitude: inlineAddress.latitude ?? null,
      longitude: inlineAddress.longitude ?? null,
      placeId: inlineAddress.placeId?.trim() || null,
      formattedAddress: inlineAddress.formattedAddress?.trim() || null,
    };
  }

  async listAdminCustomers(query: AdminCustomerQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const search = query.search?.trim();

    const where: Prisma.UserWhereInput = {
      role: UserRole.CUSTOMER,
      deletedAt: null,
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [customers, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          ...safeUserSelect,
          _count: { select: { orders: true, enquiries: true, addresses: true } },
          orders: {
            where: { status: { notIn: [OrderStatus.CANCELLED, OrderStatus.RETURNED] } },
            select: { total: true, createdAt: true },
          },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items: customers.map((c) => ({
        id: c.id,
        name: c.name,
        email: c.email,
        phone: c.phone,
        isActive: c.isActive,
        createdAt: c.createdAt,
        orderCount: c._count.orders,
        enquiryCount: c._count.enquiries,
        addressCount: c._count.addresses,
        totalSpent: c.orders.reduce((sum, o) => sum + Number(o.total), 0),
        lastOrderAt: c.orders[0]?.createdAt ?? null,
      })),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getAdminCustomer(customerId: string) {
    const customer = await this.prisma.user.findFirst({
      where: { id: customerId, role: UserRole.CUSTOMER, deletedAt: null },
      select: {
        ...safeUserSelect,
        addresses: true,
        orders: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: {
            id: true,
            orderNumber: true,
            status: true,
            paymentStatus: true,
            total: true,
            createdAt: true,
          },
        },
        enquiries: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: {
            id: true,
            enquiryNumber: true,
            enquiryType: true,
            status: true,
            createdAt: true,
          },
        },
      },
    });
    if (!customer) {
      throw new NotFoundException('Customer not found');
    }
    return {
      ...customer,
      orders: customer.orders.map((o) => ({ ...o, total: Number(o.total) })),
    };
  }

  async updateCustomerStatus(
    adminUserId: string,
    customerId: string,
    dto: UpdateCustomerStatusDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findFirst({
        where: { id: customerId, role: UserRole.CUSTOMER, deletedAt: null },
      });
      if (!existing) {
        throw new NotFoundException('Customer not found');
      }

      const updated = await tx.user.update({
        where: { id: customerId },
        data: { isActive: dto.isActive },
        select: safeUserSelect,
      });

      await this.auditLogs.record(
        {
          actorUserId: adminUserId,
          action: 'CUSTOMER_STATUS_UPDATED',
          entityType: 'User',
          entityId: customerId,
          beforeData: { isActive: existing.isActive },
          afterData: { isActive: updated.isActive },
        },
        tx,
      );

      return updated;
    });
  }

  async listAdminUsers() {
    return this.prisma.user.findMany({
      where: { role: UserRole.ADMIN, deletedAt: null },
      orderBy: [{ createdAt: 'asc' }],
      select: safeUserSelect,
    });
  }

  async createAdminUser(actorUserId: string, dto: CreateAdminUserDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('A user with this email already exists');
    }

    const passwordHash = await hashPassword(dto.password);
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: dto.name.trim(),
          email,
          phone: dto.phone?.trim() || null,
          passwordHash,
          role: UserRole.ADMIN,
          adminSubRole: dto.adminSubRole,
          isActive: true,
        },
        select: safeUserSelect,
      });

      await this.auditLogs.record(
        {
          actorUserId,
          action: 'ADMIN_USER_CREATED',
          entityType: 'User',
          entityId: created.id,
          afterData: { email: created.email, adminSubRole: created.adminSubRole },
        },
        tx,
      );

      return created;
    });
  }

  async updateAdminUser(actorUserId: string, targetId: string, dto: UpdateAdminUserDto) {
    if (actorUserId === targetId && dto.isActive === false) {
      throw new BadRequestException('You cannot deactivate your own admin account');
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findFirst({
        where: { id: targetId, role: UserRole.ADMIN, deletedAt: null },
      });
      if (!existing) {
        throw new NotFoundException('Admin user not found');
      }

      const updated = await tx.user.update({
        where: { id: targetId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone?.trim() || null } : {}),
          ...(dto.adminSubRole !== undefined ? { adminSubRole: dto.adminSubRole } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
        select: safeUserSelect,
      });

      await this.auditLogs.record(
        {
          actorUserId,
          action: 'ADMIN_USER_UPDATED',
          entityType: 'User',
          entityId: targetId,
          beforeData: {
            adminSubRole: existing.adminSubRole,
            isActive: existing.isActive,
          },
          afterData: {
            adminSubRole: updated.adminSubRole,
            isActive: updated.isActive,
          },
        },
        tx,
      );

      return updated;
    });
  }
}
