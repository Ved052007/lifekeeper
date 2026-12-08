import { getErrorConfig, type ErrorConfig } from './error-config'

export type EnvVarOverrides = Record<string, string | number | boolean>

let runtimeOverrides: EnvVarOverrides = {}

const AVAILABLE_VARS = [
  { key: 'ERROR_RETRY_MAX_ATTEMPTS', configPath: 'retry.maxAttempts', description: 'Max retry attempts', type: 'number' as const },
  { key: 'ERROR_RETRY_BASE_DELAY', configPath: 'retry.baseDelay', description: 'Base retry delay in ms', type: 'number' as const },
  { key: 'ERROR_RETRY_MAX_DELAY', configPath: 'retry.maxDelay', description: 'Max retry delay in ms', type: 'number' as const },
  { key: 'ERROR_CIRCUIT_BREAKER_FAILURE_THRESHOLD', configPath: 'circuitBreaker.failureThreshold', description: 'Failures before opening circuit', type: 'number' as const },
  { key: 'ERROR_CIRCUIT_BREAKER_RECOVERY_TIMEOUT', configPath: 'circuitBreaker.recoveryTimeout', description: 'Circuit recovery timeout in ms', type: 'number' as const },
  { key: 'ERROR_NOTIFICATIONS_MAX_PER_MINUTE', configPath: 'notifications.maxPerMinute', description: 'Max notifications per minute', type: 'number' as const },
  { key: 'ERROR_DEV_VERBOSE', configPath: 'development.verbose', description: 'Verbose development logging', type: 'boolean' as const },
]

export function getCurrentEnvVarOverrides(): EnvVarOverrides {
  return { ...runtimeOverrides }
}

export async function updateEnvVars(vars: EnvVarOverrides): Promise<EnvVarOverrides> {
  runtimeOverrides = { ...runtimeOverrides, ...vars }
  return { ...runtimeOverrides }
}

export async function removeEnvVarOverrides(keys: string[]): Promise<EnvVarOverrides> {
  for (const k of keys) delete runtimeOverrides[k]
  return { ...runtimeOverrides }
}

export async function resetToEnvDefaults(): Promise<void> {
  runtimeOverrides = {}
}

export function validateEnvVar(key: string, value: any): { valid: boolean; error?: string } {
  const def = AVAILABLE_VARS.find((v) => v.key === key)
  if (!def) return { valid: true }
  if (def.type === 'number' && Number.isNaN(Number(value))) {
    return { valid: false, error: `${key} must be a valid number` }
  }
  if (def.type === 'boolean' && typeof value !== 'boolean' && value !== 'true' && value !== 'false') {
    return { valid: false, error: `${key} must be a boolean` }
  }
  return { valid: true }
}

export function getAvailableEnvVars() {
  return AVAILABLE_VARS
}

export function configToEnvVars(config: Partial<ErrorConfig> | Record<string, any>): EnvVarOverrides {
  const result: EnvVarOverrides = {}
  if (config?.retry?.maxAttempts !== undefined) result.ERROR_RETRY_MAX_ATTEMPTS = config.retry.maxAttempts
  if (config?.retry?.baseDelay !== undefined) result.ERROR_RETRY_BASE_DELAY = config.retry.baseDelay
  if (config?.retry?.maxDelay !== undefined) result.ERROR_RETRY_MAX_DELAY = config.retry.maxDelay
  if (config?.development?.verbose !== undefined) result.ERROR_DEV_VERBOSE = config.development.verbose
  return result
}

export function envVarsToConfig(vars: EnvVarOverrides): ErrorConfig {
  const cfg = getErrorConfig()
  if (vars.ERROR_RETRY_MAX_ATTEMPTS !== undefined) cfg.retry.maxAttempts = Number(vars.ERROR_RETRY_MAX_ATTEMPTS)
  if (vars.ERROR_RETRY_BASE_DELAY !== undefined) cfg.retry.baseDelay = Number(vars.ERROR_RETRY_BASE_DELAY)
  if (vars.ERROR_RETRY_MAX_DELAY !== undefined) cfg.retry.maxDelay = Number(vars.ERROR_RETRY_MAX_DELAY)
  if (vars.ERROR_DEV_VERBOSE !== undefined) cfg.development.verbose = Boolean(vars.ERROR_DEV_VERBOSE)
  return cfg
}
