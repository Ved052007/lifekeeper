export interface DatabaseConfig {
  rateLimiting: Record<string, any>
  caching: Record<string, any>
  billing: Record<string, any>
  fileUpload: Record<string, any>
  ai: Record<string, any>
  features: Record<string, any>
}

const defaultConfig: DatabaseConfig = {
  rateLimiting: { enabled: true, maxRequests: 100, windowMs: 60000 },
  caching: { enabled: true, defaultTtl: 300 },
  billing: { enabled: true, trialDays: 14 },
  fileUpload: { maxSizeBytes: 50 * 1024 * 1024 },
  ai: { defaultProvider: 'openrouter', enableFallback: true },
  features: { documentChat: true, vectorSearch: true },
}

const orgConfigs = new Map<string, DatabaseConfig>()

export const dbConfig = {
  getDefaults: (): DatabaseConfig => structuredClone(defaultConfig),
  get: async (organizationId: string): Promise<DatabaseConfig> => {
    return orgConfigs.get(organizationId) || structuredClone(defaultConfig)
  },
  update: async (organizationId: string, partial: Partial<DatabaseConfig>): Promise<DatabaseConfig> => {
    const current = await dbConfig.get(organizationId)
    const next = { ...current, ...partial }
    orgConfigs.set(organizationId, next)
    return next
  },
  getAllConfigs: async (organizationId: string): Promise<DatabaseConfig> => {
    return dbConfig.get(organizationId)
  },
  initializeOrgDefaults: async (
    organizationId: string,
    _actorUserId?: string
  ): Promise<DatabaseConfig> => {
    const fresh = structuredClone(defaultConfig)
    orgConfigs.set(organizationId, fresh)
    return fresh
  },
}

export async function getOrgConfig(organizationId: string, category?: keyof DatabaseConfig) {
  const cfg = await dbConfig.get(organizationId)
  return category ? cfg[category] : cfg
}

export async function updateOrgConfig(
  organizationId: string,
  categoryOrPartial: keyof DatabaseConfig | Partial<DatabaseConfig>,
  value?: any,
  _actorUserId?: string
) {
  if (typeof categoryOrPartial === 'string') {
    const current = await dbConfig.get(organizationId)
    return dbConfig.update(organizationId, {
      [categoryOrPartial]: { ...(current[categoryOrPartial] || {}), ...(value || {}) },
    })
  }
  return dbConfig.update(organizationId, categoryOrPartial)
}
