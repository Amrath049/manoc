import { CatalogCacheService } from './catalog-cache.service';

describe('CatalogCacheService', () => {
  it('caches values within TTL and recomputes only after expiry or prefix invalidation', async () => {
    const cache = new CatalogCacheService();
    let calls = 0;

    const first = await cache.getOrSet('products:public:list:p1', 60, async () => {
      calls += 1;
      return { count: calls };
    });
    const second = await cache.getOrSet('products:public:list:p1', 60, async () => {
      calls += 1;
      return { count: calls };
    });

    expect(first).toEqual({ count: 1 });
    expect(second).toEqual({ count: 1 });
    expect(calls).toBe(1);

    cache.invalidatePrefix('products:');
    const third = await cache.getOrSet('products:public:list:p1', 60, async () => {
      calls += 1;
      return { count: calls };
    });

    expect(third).toEqual({ count: 2 });
    expect(calls).toBe(2);
  });

  it('expires stale entries when TTL elapses', async () => {
    const cache = new CatalogCacheService();
    cache.set('settings:public', { currency: 'INR' }, -1);
    expect(cache.get('settings:public')).toBeUndefined();
  });
});
