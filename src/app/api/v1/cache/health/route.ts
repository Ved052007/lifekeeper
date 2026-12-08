import { normalizeError } from '@/lib/errors/normalize-error';
import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import cacheService from '@/lib/cache/redis';
import { cacheInvalidator } from '@/lib/cache/invalidation';
import { isPlatformAdmin } from '@/lib/security/platform-admin';

export async function GET() {
  try {
    const redisStatus = cacheService.getStatus();
    const { userId } = await auth().catch(() => ({ userId: null }));

    // Public health probes receive a minimal read-only status without triggering Redis writes
    if (!userId || !isPlatformAdmin(userId)) {
      const healthy = Boolean(redisStatus.connected);
      return NextResponse.json(
        {
          healthy,
          timestamp: new Date().toISOString(),
        },
        {
          status: healthy ? 200 : 503,
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
          },
        }
      );
    }

    // Platform admins can run full read/write/invalidation diagnostics
    const testKey = 'health:check:' + Date.now();
    const testValue = JSON.stringify({ timestamp: Date.now(), test: true });

    const setResult = await cacheService.set(testKey, testValue, 10);
    const getResult = await cacheService.get(testKey);
    const existsResult = await cacheService.exists(testKey);
    const deleteResult = await cacheService.del(testKey);
    const invalidationHealth = await cacheInvalidator.healthCheck();

    const performanceStart = Date.now();
    await cacheService.set('perf:test', 'test', 5);
    const performanceEnd = Date.now();
    const latency = performanceEnd - performanceStart;
    await cacheService.del('perf:test');

    const allHealthy =
      redisStatus.connected &&
      redisStatus.redis &&
      setResult &&
      getResult === testValue &&
      existsResult &&
      deleteResult &&
      invalidationHealth.healthy;

    return NextResponse.json(
      {
        healthy: allHealthy,
        timestamp: new Date().toISOString(),
        redis: {
          connected: redisStatus.connected,
          client: redisStatus.redis,
        },
        operations: {
          set: setResult,
          get: getResult === testValue,
          exists: existsResult,
          delete: deleteResult,
        },
        invalidation: invalidationHealth,
        performance: {
          latency: `${latency}ms`,
          status: latency < 100 ? 'good' : latency < 500 ? 'fair' : 'poor',
        },
      },
      {
        status: allHealthy ? 200 : 503,
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        },
      }
    );
  } catch (caughtError) {
    const error = normalizeError(caughtError);
    console.error('Cache health check error:', error);

    return NextResponse.json(
      {
        healthy: false,
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
