import { cacheManager } from '@/lib/cache'

export interface EnhancedCacheOptions {
  ttl?: number
  tags?: string[]
  namespace?: string
  staleWhileRevalidate?: boolean
  showErrorToUser?: boolean
  showLoadingToUser?: boolean
  circuitBreakerKey?: string
  backgroundRefresh?: boolean
  userFriendlyErrorMessage?: string
  silentFail?: boolean
}

export interface EnhancedCacheResult<T> {
  data: T
  cached: boolean
  source: 'memory' | 'redis' | 'fresh'
  timestamp: number
  performance: {
    duration: number
    cacheHit: boolean
    source: 'cache' | 'network' | 'fallback'
    retryCount: number
  }
  warnings?: string[]
  errors?: string[]
  degraded?: boolean
}

class EnhancedCacheManager {
  private hits = 0
  private misses = 0

  async get<T>(key: string): Promise<T | null> {
    return cacheManager.get<T>(key)
  }

  async set<T>(key: string, value: T, options?: EnhancedCacheOptions): Promise<void> {
    await cacheManager.set(key, value, options?.ttl ?? 300)
  }

  async getOrFetch<T>(
    key: string,
    fetcher: () => Promise<T>,
    options?: EnhancedCacheOptions
  ): Promise<EnhancedCacheResult<T>> {
    const startedAt = Date.now()
    const cached = await this.get<T>(key)
    if (cached !== null) {
      this.hits += 1
      return {
        data: cached,
        cached: true,
        source: 'memory',
        timestamp: Date.now(),
        performance: {
          duration: Date.now() - startedAt,
          cacheHit: true,
          source: 'cache',
          retryCount: 0,
        },
        warnings: [],
        errors: [],
        degraded: false,
      }
    }
    this.misses += 1
    const data = await fetcher()
    await this.set(key, data, options)
    return {
      data,
      cached: false,
      source: 'fresh',
      timestamp: Date.now(),
      performance: {
        duration: Date.now() - startedAt,
        cacheHit: false,
        source: 'network',
        retryCount: 0,
      },
      warnings: [],
      errors: [],
      degraded: false,
    }
  }

  async withCache<T>(
    key: string,
    fetcher: () => Promise<T>,
    options?: EnhancedCacheOptions
  ): Promise<EnhancedCacheResult<T>> {
    return this.getOrFetch(key, fetcher, options)
  }

  async invalidate(pattern: string, _options?: EnhancedCacheOptions): Promise<number> {
    return cacheManager.invalidatePattern(pattern)
  }

  async flush(): Promise<boolean> {
    this.hits = 0
    this.misses = 0
    return cacheManager.flush()
  }

  destroy(): void {
    this.hits = 0
    this.misses = 0
  }

  getHealthMetrics() {
    const total = this.hits + this.misses
    return {
      status: 'healthy' as const,
      connectionStatus: 'connected' as const,
      hits: this.hits,
      misses: this.misses,
      hitRate: total > 0 ? this.hits / total : 0,
      circuitBreakerState: 'closed' as const,
      lastCheckedAt: Date.now(),
    }
  }
}

export const enhancedCacheManager = new EnhancedCacheManager()
export default enhancedCacheManager
