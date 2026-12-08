export const app = {
  url: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
  apiUrl: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api',
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isDevelopment: process.env.NODE_ENV !== 'production',
}

export const auth = {
  clerkPublishableKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || '',
  clerkSecretKey: process.env.CLERK_SECRET_KEY || '',
  clerkWebhookSecret: process.env.CLERK_WEBHOOK_SECRET || '',
  internalApiKey: process.env.INTERNAL_API_KEY || '',
  cronSecret: process.env.CRON_SECRET || '',
  jwtSecret: process.env.JWT_SECRET || '',
  encryptionKey: process.env.ENCRYPTION_KEY || '',
}

export const ai = {
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiOrganizationId: process.env.OPENAI_ORGANIZATION_ID || '',
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',
  googleApiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY || '',
  googleAiApiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY || '',
  azureOpenaiApiKey: process.env.AZURE_OPENAI_API_KEY || '',
  azureOpenaiEndpoint: process.env.AZURE_OPENAI_ENDPOINT || '',
  openrouterApiKey: process.env.OPENROUTER_API_KEY || '',
  openrouterAppName: process.env.OPENROUTER_APP_NAME || 'Lifekeeper',
  openrouterSiteUrl: process.env.OPENROUTER_SITE_URL || 'http://localhost:3000',
  openrouterSmartRouting: process.env.OPENROUTER_SMART_ROUTING !== 'false',
  openrouterCostOptimization: process.env.OPENROUTER_COST_OPTIMIZATION !== 'false',
  openrouterPromptCacheEnabled: process.env.OPENROUTER_PROMPT_CACHE_ENABLED !== 'false',
  openrouterPromptCacheTtl: Number(process.env.OPENROUTER_PROMPT_CACHE_TTL) || 300,
  openrouterPromptCacheMinTokens: Number(process.env.OPENROUTER_PROMPT_CACHE_MIN_TOKENS) || 1024,
  openrouterCacheBreakpointStrategy: (process.env.OPENROUTER_CACHE_BREAKPOINT_STRATEGY || 'auto') as
    | 'auto'
    | 'manual'
    | 'none',
  modelFast: process.env.AI_MODEL_FAST || 'gpt-4o-mini',
  modelBalanced: process.env.AI_MODEL_BALANCED || 'gpt-4o',
  modelPowerful: process.env.AI_MODEL_POWERFUL || 'claude-3-5-sonnet-20241022',
  retryAttempts: Number(process.env.AI_RETRY_ATTEMPTS) || 3,
  retryDelay: Number(process.env.AI_RETRY_DELAY) || 1000,
  circuitBreakerThreshold: Number(process.env.AI_CIRCUIT_BREAKER_THRESHOLD) || 5,
  circuitBreakerTimeout: Number(process.env.AI_CIRCUIT_BREAKER_TIMEOUT) || 60000,
  perRequestCostLimit: Number(process.env.AI_PER_REQUEST_COST_LIMIT) || 1.0,
  dailyCostLimit: Number(process.env.AI_DAILY_COST_LIMIT) || 50.0,
  monthlyCostLimit: Number(process.env.AI_MONTHLY_COST_LIMIT) || 500.0,
  defaultTimeout: Number(process.env.AI_DEFAULT_TIMEOUT) || 30000,
  maxTokens: Number(process.env.AI_MAX_TOKENS) || 4000,
  maxConcurrentRequests: Number(process.env.AI_MAX_CONCURRENT_REQUESTS) || 10,
  enableCaching: process.env.AI_ENABLE_CACHING !== 'false',
  enableFallback: process.env.AI_ENABLE_FALLBACK !== 'false',
  enableCircuitBreaker: process.env.AI_ENABLE_CIRCUIT_BREAKER !== 'false',
  enableDemoProvider: process.env.AI_ENABLE_DEMO_PROVIDER === 'true',
}

export const imageRouter = {
  apiKey: process.env.IMAGEROUTER_API_KEY || '',
  baseUrl: process.env.IMAGEROUTER_BASE_URL || 'https://api.imagerouter.io',
  timeout: Number(process.env.IMAGEROUTER_TIMEOUT) || 60000,
  maxRetries: Number(process.env.IMAGEROUTER_MAX_RETRIES) || 3,
  retryDelay: Number(process.env.IMAGEROUTER_RETRY_DELAY) || 1000,
  rateLimit: {
    requestsPerMinute: Number(process.env.IMAGEROUTER_RPM) || 30,
    maxConcurrent: Number(process.env.IMAGEROUTER_MAX_CONCURRENT) || 5,
  },
  costOptimization: (process.env.IMAGEROUTER_COST_OPTIMIZATION || 'balanced') as
    | 'balanced'
    | 'aggressive'
    | 'conservative',
  defaultModels: {
    image: process.env.IMAGEROUTER_DEFAULT_IMAGE_MODEL || 'openai/gpt-image-1',
    video: process.env.IMAGEROUTER_DEFAULT_VIDEO_MODEL || 'google/veo-2',
    edit: process.env.IMAGEROUTER_DEFAULT_EDIT_MODEL || 'openai/gpt-image-1',
  },
  defaultQuality: (process.env.IMAGEROUTER_DEFAULT_QUALITY || 'auto') as 'auto' | 'low' | 'medium' | 'high',
  defaultResponseFormat: (process.env.IMAGEROUTER_DEFAULT_FORMAT || 'url') as 'url' | 'b64_json',
  caching: {
    enabled: process.env.IMAGEROUTER_CACHING !== 'false',
    ttl: Number(process.env.IMAGEROUTER_CACHE_TTL) || 3600,
  },
}

export const stripe = {
  publishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '',
  secretKey: process.env.STRIPE_SECRET_KEY || '',
  webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
  priceStarter: process.env.STRIPE_PRICE_STARTER || '',
  priceProfessional: process.env.STRIPE_PRICE_PROFESSIONAL || '',
  priceAgency: process.env.STRIPE_PRICE_AGENCY || '',
}

export const fileUpload = {
  maxSize: Number(process.env.MAX_FILE_UPLOAD_SIZE) || 50 * 1024 * 1024, // 50MB
  allowedTypes: [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/markdown',
    'text/csv',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
  ],
}
