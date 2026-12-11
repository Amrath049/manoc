import { Injectable, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CatalogCacheService } from '../common/services/catalog-cache.service';
import { PrismaService } from '../database/prisma.service';
import { UpdateAdminSettingsDto } from './dto/settings.dto';

const ADMIN_SETTING_KEYS = [
  'general',
  'shipping',
  'cod',
  'contact_details',
  'tax',
  'notifications',
] as const;

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    @Optional() private readonly cache?: CatalogCacheService,
  ) {}

  async getPublicSettings() {
    const compute = async () => {
      const rows = await this.prisma.systemSetting.findMany({
        where: {
          key: { in: ['shipping', 'cod', 'contact_details', 'general'] },
        },
      });

      const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
      const shipping = (map.shipping ?? {}) as Record<string, unknown>;
      const cod = (map.cod ?? {}) as Record<string, unknown>;
      const contact = (map.contact_details ?? {}) as Record<string, unknown>;
      const general = (map.general ?? {}) as Record<string, unknown>;

      return {
        currency: typeof general.currency === 'string' ? general.currency : 'INR',
        shipping: {
          defaultShippingCharge: Number(shipping.defaultShippingCharge ?? 80),
          freeShippingThreshold: Number(shipping.freeShippingThreshold ?? 2000),
          dispatchTime: String(shipping.dispatchTime ?? '3–5 business days'),
        },
        cod: {
          enabled: cod.enabled !== false,
          maxOrderValue: Number(cod.maxOrderValue ?? 10000),
        },
        contact: {
          phone: String(contact.phone ?? ''),
          whatsapp: String(contact.whatsapp ?? ''),
          supportEmail: String(contact.supportEmail ?? ''),
          businessHours: String(contact.businessHours ?? ''),
        },
      };
    };

    return this.cache ? this.cache.getOrSet('settings:public', 60, compute) : compute();
  }

  async getAdminSettings() {
    const rows = await this.prisma.systemSetting.findMany({
      where: { key: { in: [...ADMIN_SETTING_KEYS] } },
    });
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value])) as Record<
      string,
      Record<string, unknown>
    >;

    return {
      general: map.general ?? { brandName: 'MANOC', currency: 'INR', timezone: 'Asia/Kolkata' },
      shipping: map.shipping ?? {
        defaultShippingCharge: 80,
        freeShippingThreshold: 2000,
        dispatchTime: '3–5 business days',
      },
      cod: map.cod ?? { enabled: true, maxOrderValue: 10000 },
      contact_details: map.contact_details ?? {
        phone: '',
        whatsapp: '',
        supportEmail: '',
        businessHours: 'Mon–Sat, 10 AM – 7 PM IST',
      },
      tax: map.tax ?? { gstRatePercent: 0, inclusivePricing: true },
      notifications: map.notifications ?? {
        orderAlerts: true,
        enquiryAlerts: true,
        lowStockAlerts: true,
      },
    };
  }

  async updateAdminSettings(adminUserId: string, dto: UpdateAdminSettingsDto) {
    const entries = Object.entries(dto).filter(
      ([k, val]) =>
        (ADMIN_SETTING_KEYS as readonly string[]).includes(k) && val !== undefined,
    ) as Array<[string, Record<string, unknown>]>;

    await this.prisma.$transaction(async (tx) => {
      for (const [key, value] of entries) {
        const existing = await tx.systemSetting.findUnique({ where: { key } });
        const merged = {
          ...((existing?.value as Record<string, unknown> | undefined) ?? {}),
          ...value,
        };
        await tx.systemSetting.upsert({
          where: { key },
          update: {
            value: merged as unknown as Prisma.InputJsonValue,
            updatedByUserId: adminUserId,
          },
          create: {
            key,
            value: merged as unknown as Prisma.InputJsonValue,
            updatedByUserId: adminUserId,
          },
        });
      }

      await this.auditLogs.record(
        {
          actorUserId: adminUserId,
          action: 'SETTINGS_UPDATED',
          entityType: 'SystemSetting',
          entityId: entries.map(([k]) => k).join(',') || 'none',
          afterData: dto as unknown as Record<string, unknown>,
        },
        tx,
      );
    });

    this.cache?.invalidatePrefix('settings:');
    return this.getAdminSettings();
  }
}
