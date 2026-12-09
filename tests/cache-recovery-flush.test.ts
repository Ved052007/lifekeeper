import { enhancedCacheManager } from '@/lib/cache/enhanced-cache-manager';
import { cacheManager } from '@/lib/cache';

describe('EnhancedCacheManager & Auto-Recovery Flush Verification', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(() => {
    enhancedCacheManager.destroy();
  });

  test('enhancedCacheManager provides a real flush() method', () => {
    expect(typeof enhancedCacheManager.flush).toBe('function');
  });

  test('enhancedCacheManager.flush() delegates to cacheManager.flush()', async () => {
    const spy = jest.spyOn(cacheManager, 'flush').mockResolvedValue(true);

    const result = await enhancedCacheManager.flush();

    expect(result).toBe(true);
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  test('getHealthMetrics does not crash and provides connection status without ioredis import', () => {
    const metrics = enhancedCacheManager.getHealthMetrics();
    expect(metrics).toBeDefined();
    expect(['connected', 'disconnected', 'degraded']).toContain(metrics.connectionStatus);
    expect(typeof metrics.hitRate).toBe('number');
  });

  test('account-scoped cache hits and misses return data', async () => {
    const value = { name: 'Synthetic preferences' };
    const get = jest.spyOn(cacheManager, 'get').mockResolvedValueOnce(null).mockResolvedValueOnce(value);
    const set = jest.spyOn(cacheManager, 'set').mockResolvedValue(true);
    const fetchPreferences = jest.fn().mockResolvedValue(value);
    const scope = { userId: 'fixture-user', organizationId: 'fixture-organization' };
    try {
      await expect(cacheManager.withCache('fixture', fetchPreferences, scope)).resolves.toMatchObject({ data: value, cached: false });
      await expect(cacheManager.withCache('fixture', fetchPreferences, scope)).resolves.toMatchObject({ data: value, cached: true });
      expect(fetchPreferences).toHaveBeenCalledTimes(1);
      expect(set).toHaveBeenCalledTimes(1);
    } finally {
      get.mockRestore();
      set.mockRestore();
    }
  });
});
