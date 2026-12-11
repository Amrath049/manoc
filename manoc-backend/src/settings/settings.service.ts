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
  'homepage_banner',
] as const;

const DEFAULT_HOMEPAGE_BANNER = {
  announcementText: 'Made for everyday. Made to be yours.',
  announcementRightText: 'Free shipping on orders ₹2,000+',
  heroEyebrow: 'THE EVERYDAY COLLECTION',
  heroHeadingLine1: 'Everyday pieces.',
  heroHeadingItalic: 'Uniquely you.',
  heroSubtitle:
    'Original fashion. Personal prints. Discover your next favourite tee, or bring your own artwork to life.',
  heroCtaLabel: 'Shop Collection',
  heroImageUrl: '/images/manoc-printed-campaign.png',
  heroImageAssetId: null as string | null,
  heroBadgeText: 'WEAR YOUR POINT OF VIEW.',
};

function readBannerText(raw: Record<string, unknown>, key: keyof typeof DEFAULT_HOMEPAGE_BANNER): string {
  const value = raw[key];
  if (typeof value === 'string') return value;
  return String(DEFAULT_HOMEPAGE_BANNER[key] ?? '');
}

function normalizeHomepageBanner(raw?: Record<string, unknown>) {
  const source = raw ?? {};
  const imageAssetId =
    typeof source.heroImageAssetId === 'string' && source.heroImageAssetId.trim()
      ? source.heroImageAssetId.trim()
      : null;
  const rawImageUrl =
    typeof source.heroImageUrl === 'string' && source.heroImageUrl.trim()
      ? source.heroImageUrl.trim()
      : DEFAULT_HOMEPAGE_BANNER.heroImageUrl;

  return {
    announcementText: readBannerText(source, 'announcementText'),
    announcementRightText: readBannerText(source, 'announcementRightText'),
    heroEyebrow: readBannerText(source, 'heroEyebrow'),
    heroHeadingLine1: readBannerText(source, 'heroHeadingLine1'),
    heroHeadingItalic: readBannerText(source, 'heroHeadingItalic'),
    heroSubtitle: readBannerText(source, 'heroSubtitle'),
    heroCtaLabel: readBannerText(source, 'heroCtaLabel'),
    heroImageUrl: rawImageUrl,
    heroImageAssetId: imageAssetId,
    heroBadgeText: readBannerText(source, 'heroBadgeText'),
  };
}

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
          key: { in: ['shipping', 'cod', 'contact_details', 'general', 'homepage_banner'] },
        },
      });

      const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
      const shipping = (map.shipping ?? {}) as Record<string, unknown>;
      const cod = (map.cod ?? {}) as Record<string, unknown>;
      const contact = (map.contact_details ?? {}) as Record<string, unknown>;
      const general = (map.general ?? {}) as Record<string, unknown>;
      const homepage = normalizeHomepageBanner((map.homepage_banner ?? {}) as Record<string, unknown>);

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
        homepage,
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
      homepage_banner: normalizeHomepageBanner(map.homepage_banner),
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
