import cacheService from './cache/redis'
import { redis } from './redis'

export interface WithCacheOptions {
  ttl?: number
  organizationId?: string
  userId?: string
  tags?: string[]
  prefix?: string
}

class CacheManager {
  async get<T = any>(key: string): Promise<T | null> {
    return cacheService.get<T>(key)
  }

  async set(key: string, value: any, ttlSeconds = 300): Promise<boolean> {
    return cacheService.set(key, value, ttlSeconds)
  }

  async del(key: string): Promise<boolean> {
    return cacheService.del(key)
  }

  async delete(key: string): Promise<boolean> {
    return cacheService.del(key)
  }

  async invalidate(keyOrPattern: string): Promise<number> {
    if (keyOrPattern.includes('*')) {
      return this.invalidatePattern(keyOrPattern)
    }
    await this.del(keyOrPattern)
    return 1
  }

  async invalidatePattern(pattern: string): Promise<number> {
    const keys = await redis.keys(pattern)
    if (keys.length === 0) return 0
    return redis.del(...keys)
  }

  async flush(): Promise<boolean> {
    return this.clear()
  }

  userCacheKeyFor(userId: string, suffix: string, params?: Record<string, any>): string {
    const paramKey = params ? `:${JSON.stringify(params)}` : ''
    return `user:${userId}:${suffix}${paramKey}`
  }

  async withCache<T>(
    key: string,
    fn: () => Promise<T>,
    options: WithCacheOptions | number = 300
  ): Promise<{ data: T; cached: boolean; key: string }> {
    const ttlSeconds = typeof options === 'number' ? options : (options.ttl ?? 300)
    const existing = await this.get<T>(key)
    if (existing !== null) {
      return { data: existing, cached: true, key }
    }
    const fresh = await fn()
    await this.set(key, fresh, ttlSeconds)
    return { data: fresh, cached: false, key }
  }

  async getOrSet<T>(key: string, fn: () => Promise<T>, ttlSeconds = 300): Promise<T> {
    const { data } = await this.withCache(key, fn, ttlSeconds)
    return data
  }

  async clear(): Promise<boolean> {
    return cacheService.clear()
  }

  async getStats() {
    return cacheService.getStats()
  }
}

export const cacheManager = new CacheManager()
export default cacheManager
