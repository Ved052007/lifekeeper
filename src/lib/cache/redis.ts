import { isDistributedRedisConfigured, redis } from '@/lib/redis'

class CacheService {
  async get<T = unknown>(key: string): Promise<T | null> {
    const raw = await redis.get(key)
    if (raw === null || raw === undefined) return null
    if (typeof raw === 'string') {
      try {
        return JSON.parse(raw) as T
      } catch {
        return raw as unknown as T
      }
    }
    return raw as T
  }

  async set(key: string, value: unknown, ttlSeconds = 300): Promise<boolean> {
    await redis.set(key, JSON.stringify(value), { ex: ttlSeconds })
    return true
  }

  async del(key: string): Promise<boolean> {
    await redis.del(key)
    return true
  }

  async exists(key: string): Promise<boolean> {
    return (await redis.exists(key)) > 0
  }

  getStatus(): { connected: boolean; redis: string; mode: string; latencyMs: number } {
    const mode = isDistributedRedisConfigured() ? 'upstash' : 'in-memory'
    return { connected: true, redis: mode, mode, latencyMs: 0 }
  }

  async healthCheck(): Promise<{ healthy: boolean; latencyMs: number; mode: string }> {
    const start = Date.now()
    await redis.ping()
    const mode = isDistributedRedisConfigured() ? 'upstash' : 'in-memory'
    return { healthy: true, latencyMs: Date.now() - start, mode }
  }

  async getStats(): Promise<{ keys: number; hits: number; misses: number; mode: string }> {
    const keys = await redis.keys('*')
    const mode = isDistributedRedisConfigured() ? 'upstash' : 'in-memory'
    return { keys: keys.length, hits: 0, misses: 0, mode }
  }

  async clear(): Promise<boolean> {
    await redis.flushall()
    return true
  }

  async flush(): Promise<boolean> {
    return this.clear()
  }
}

export const cacheService = new CacheService()
export default cacheService
