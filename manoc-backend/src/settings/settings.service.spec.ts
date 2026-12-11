import { SettingsService } from './settings.service';

describe('SettingsService homepage banner controls', () => {
  const rowsStore = new Map<string, Record<string, unknown>>();
  const systemSettingMock = {
    findMany: jest.fn(async ({ where }: { where: { key: { in: string[] } } }) =>
      where.key.in
        .filter((key) => rowsStore.has(key))
        .map((key) => ({ key, value: rowsStore.get(key) })),
    ),
    findUnique: jest.fn(async ({ where }: { where: { key: string } }) =>
      rowsStore.has(where.key) ? { key: where.key, value: rowsStore.get(where.key) } : null,
    ),
    upsert: jest.fn(
      async ({
        where,
        update,
      }: {
        where: { key: string };
        update: { value: Record<string, unknown> };
      }) => {
        rowsStore.set(where.key, update.value);
        return { key: where.key, value: update.value };
      },
    ),
  };
  const prismaMock = {
    systemSetting: systemSettingMock,
    $transaction: jest.fn(
      async (fn: (tx: { systemSetting: typeof systemSettingMock }) => Promise<unknown>) =>
        fn({ systemSetting: systemSettingMock }),
    ),
  };

  const auditLogsMock = {
    record: jest.fn().mockResolvedValue(undefined),
  };

  const cacheMock = {
    getOrSet: jest.fn((_key: string, _ttl: number, compute: () => Promise<unknown>) => compute()),
    invalidatePrefix: jest.fn(),
  };

  beforeEach(() => {
    rowsStore.clear();
    jest.clearAllMocks();
  });

  it('returns sensible defaults and persists homepage_banner updates into public settings', async () => {
    const service = new SettingsService(
      prismaMock as never,
      auditLogsMock as never,
      cacheMock as never,
    );

    const initialPublic = await service.getPublicSettings();
    expect(initialPublic.homepage.heroHeadingLine1).toBe('Everyday pieces.');
    expect(initialPublic.homepage.heroImageUrl).toBe('/images/manoc-printed-campaign.png');

    const updatedAdmin = await service.updateAdminSettings('admin-1', {
      homepage_banner: {
        announcementText: 'Festive Drop Live Now.',
        announcementRightText: 'Express dispatch across India',
        heroHeadingLine1: 'Signature drops.',
        heroHeadingItalic: 'Crafted daily.',
        heroImageUrl: 'https://assets.manoc.in/public/banners/admin-1/hero.jpg',
        heroImageAssetId: '11111111-1111-4111-8111-111111111111',
      },
    });

    expect(updatedAdmin.homepage_banner.announcementText).toBe('Festive Drop Live Now.');
    expect(cacheMock.invalidatePrefix).toHaveBeenCalledWith('settings:');

    const refreshedPublic = await service.getPublicSettings();
    expect(refreshedPublic.homepage).toEqual(
      expect.objectContaining({
        announcementText: 'Festive Drop Live Now.',
        announcementRightText: 'Express dispatch across India',
        heroHeadingLine1: 'Signature drops.',
        heroHeadingItalic: 'Crafted daily.',
        heroImageUrl: 'https://assets.manoc.in/public/banners/admin-1/hero.jpg',
        heroImageAssetId: '11111111-1111-4111-8111-111111111111',
      }),
    );
  });
});
