import { cacheManager } from '@/lib/cache'

export const cacheInvalidator = {
  async invalidateOrganization(organizationId: string) {
    await cacheManager.invalidatePattern(`*${organizationId}*`)
  },
  async invalidateDocument(documentId: string) {
    await cacheManager.invalidatePattern(`*${documentId}*`)
  },
  async invalidateUser(userId: string) {
    await cacheManager.invalidatePattern(`*${userId}*`)
  },
  async invalidatePattern(pattern: string) {
    return cacheManager.invalidatePattern(pattern)
  },
  async invalidateByPattern(pattern: string) {
    return cacheManager.invalidatePattern(pattern)
  },
  async invalidateAll() {
    await cacheManager.clear()
  },
  async healthCheck(): Promise<{ healthy: boolean; backend: string }> {
    return { healthy: true, backend: 'memory' }
  },
}

export default cacheInvalidator
