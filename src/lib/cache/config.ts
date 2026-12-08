export const CACHE_TTL = {
  SHORT: Number(process.env.CACHE_TTL_SHORT) || 60,
  MEDIUM: Number(process.env.CACHE_TTL_MEDIUM) || 300,
  LONG: Number(process.env.CACHE_TTL_LONG) || 3600,
  DAY: Number(process.env.CACHE_TTL_DAY) || 86400,
  short: Number(process.env.CACHE_TTL_SHORT) || 60,
  medium: Number(process.env.CACHE_TTL_MEDIUM) || 300,
  long: Number(process.env.CACHE_TTL_LONG) || 3600,
  day: Number(process.env.CACHE_TTL_DAY) || 86400,
}

export const cacheConfig = {
  ttl: CACHE_TTL,
  timeout: Number(process.env.CACHE_TIMEOUT) || 5000,
  enabled: true,
  prefix: 'lifekeeper:',
  prefixes: {
    user: 'user:',
    org: 'org:',
    doc: 'doc:',
    match: 'match:',
    ai: 'ai:',
  },
}

export default cacheConfig
