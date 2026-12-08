export interface ErrorConfig {
  retry: {
    maxAttempts: number
    baseDelay: number
    maxDelay: number
  }
  circuitBreaker: {
    failureThreshold: number
    recoveryTimeout: number
    monitoringWindow: number
    errorRateThreshold: number
  }
  notifications: {
    maxPerMinute: number
    cooldown: number
  }
  health: {
    checkInterval: number
    warningThreshold: number
    criticalThreshold: number
  }
  reporting: {
    flushInterval: number
  }
  ai: {
    costWarningThreshold: number
    costCriticalThreshold: number
  }
  development: {
    verbose: boolean
    detailed: boolean
    console: boolean
    mockErrors: boolean
  }
  recovery: {
    timeout: number
  }
}

const defaultErrorConfig: ErrorConfig = {
  retry: {
    maxAttempts: Number(process.env.ERROR_RETRY_MAX_ATTEMPTS) || 3,
    baseDelay: Number(process.env.ERROR_RETRY_BASE_DELAY) || 1000,
    maxDelay: Number(process.env.ERROR_RETRY_MAX_DELAY) || 30000,
  },
  circuitBreaker: {
    failureThreshold: Number(process.env.ERROR_CIRCUIT_BREAKER_FAILURE_THRESHOLD) || 5,
    recoveryTimeout: Number(process.env.ERROR_CIRCUIT_BREAKER_RECOVERY_TIMEOUT) || 30000,
    monitoringWindow: Number(process.env.ERROR_CIRCUIT_BREAKER_MONITORING_WINDOW) || 60000,
    errorRateThreshold: Number(process.env.ERROR_CIRCUIT_BREAKER_ERROR_RATE) || 0.5,
  },
  notifications: {
    maxPerMinute: Number(process.env.ERROR_NOTIFICATIONS_MAX_PER_MINUTE) || 10,
    cooldown: Number(process.env.ERROR_NOTIFICATIONS_COOLDOWN) || 300000,
  },
  health: {
    checkInterval: Number(process.env.ERROR_HEALTH_CHECK_INTERVAL) || 30000,
    warningThreshold: Number(process.env.ERROR_HEALTH_WARNING_THRESHOLD) || 5,
    criticalThreshold: Number(process.env.ERROR_HEALTH_CRITICAL_THRESHOLD) || 10,
  },
  reporting: {
    flushInterval: Number(process.env.ERROR_REPORTING_FLUSH_INTERVAL) || 60000,
  },
  ai: {
    costWarningThreshold: Number(process.env.ERROR_AI_COST_WARNING) || 100,
    costCriticalThreshold: Number(process.env.ERROR_AI_COST_CRITICAL) || 500,
  },
  development: {
    verbose: process.env.ERROR_DEV_VERBOSE === 'true',
    detailed: process.env.ERROR_DEV_DETAILED === 'true',
    console: process.env.ERROR_DEV_CONSOLE !== 'false',
    mockErrors: process.env.ERROR_DEV_MOCK_ERRORS === 'true',
  },
  recovery: {
    timeout: Number(process.env.ERROR_RECOVERY_TIMEOUT) || 60000,
  },
}

export function getErrorConfig(): ErrorConfig {
  return structuredClone(defaultErrorConfig)
}

export function validateConfig(config: Record<string, any>): { valid: boolean; errors: string[] } {
  const errors: string[] = []
  if (!config || typeof config !== 'object') {
    errors.push('Configuration must be an object')
  }
  return { valid: errors.length === 0, errors }
}
