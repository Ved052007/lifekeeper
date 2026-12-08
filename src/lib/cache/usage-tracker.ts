const usageStats = new Map<string, { requests: number; tokens: number; cost: number; updatedAt: number }>()

export const usageTracker = {
  async track(orgId: string, metrics: { requests?: number; tokens?: number; cost?: number }) {
    const cur = usageStats.get(orgId) || { requests: 0, tokens: 0, cost: 0, updatedAt: Date.now() }
    cur.requests += metrics.requests ?? 1
    cur.tokens += metrics.tokens ?? 0
    cur.cost += metrics.cost ?? 0
    cur.updatedAt = Date.now()
    usageStats.set(orgId, cur)
    return cur
  },
  async getStats(orgId: string) {
    return usageStats.get(orgId) || { requests: 0, tokens: 0, cost: 0, updatedAt: Date.now() }
  },
  async getAllStats() {
    return Object.fromEntries(usageStats.entries())
  },
  async getUserUsageStats(
    _userId: string,
    _startDate?: Date,
    _endDate?: Date,
    organizationId?: string
  ) {
    const key = organizationId || _userId
    const cur = usageStats.get(key) || { requests: 0, tokens: 0, cost: 0, updatedAt: Date.now() }
    return {
      totalRequests: cur.requests,
      totalTokens: cur.tokens,
      totalCost: cur.cost,
      updatedAt: cur.updatedAt,
    }
  },
  async getTopResourcesByUsage(
    _userId: string,
    _organizationId?: string,
    _limit = 10,
    _startDate?: Date,
    _endDate?: Date
  ) {
    return [] as Array<{ resourceId: string; resourceType: string; count: number }>
  },
}

export default usageTracker
