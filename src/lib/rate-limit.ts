import { NextRequest, NextResponse } from 'next/server';
import { isDistributedRedisConfigured, redis } from '@/lib/redis';
import { prisma } from '@/lib/db';

export interface RateLimitConfig {
  windowMs: number;
  maxRequests?: number;
  max?: number;
  message?: string;
  keyGenerator?: (req: NextRequest) => string;
}

export interface RateLimitResult {
  success: boolean;
  allowed: boolean;
  limit: number;
  remaining: number;
  resetTime: number;
  retryAfter?: number;
  backend?: 'redis' | 'postgres' | 'memory';
  headers: Record<string, string>;
}

export const rateLimitConfigs: Record<string, RateLimitConfig & { message: string }> = {
  ai: {
    windowMs: 60 * 1000,
    maxRequests: 60,
    message: 'Too many AI requests, please try again shortly.',
  },
  upload: {
    windowMs: 60 * 1000,
    maxRequests: 30,
    message: 'Too many file uploads, please try again shortly.',
  },
  api: {
    windowMs: 60 * 1000,
    maxRequests: 120,
    message: 'Rate limit exceeded, please try again shortly.',
  },
  auth: {
    windowMs: 60 * 1000,
    maxRequests: 30,
    message: 'Too many authentication attempts.',
  },
  search: {
    windowMs: 60 * 1000,
    maxRequests: 60,
    message: 'Too many search requests, please try again shortly.',
  },
};

const counters = new Map<string, { count: number; resetAt: number }>();
const memoryCapacity = 5000;
let lastSweep = 0;

function buildResult(
  count: number,
  maxRequests: number,
  resetAt: number,
  backend: 'redis' | 'postgres' | 'memory'
): RateLimitResult {
  const now = Date.now();
  const remaining = Math.max(0, maxRequests - count);
  const allowed = count <= maxRequests;
  const retryAfter = allowed ? undefined : Math.max(1, Math.ceil((resetAt - now) / 1000));
  const headers: Record<string, string> = {
    'X-RateLimit-Limit': String(maxRequests),
    'X-RateLimit-Remaining': String(remaining),
    'X-RateLimit-Reset': String(Math.ceil(resetAt / 1000)),
  };
  if (retryAfter !== undefined) {
    headers['Retry-After'] = String(retryAfter);
  }
  return {
    success: allowed,
    allowed,
    limit: maxRequests,
    remaining,
    resetTime: resetAt,
    retryAfter,
    backend,
    headers,
  };
}

function evaluateMemoryLimit(key: string, windowMs: number, maxRequests: number): RateLimitResult {
  const now = Date.now();
  if (counters.size >= memoryCapacity && now - lastSweep >= 1000) {
    lastSweep = now;
    for (const [k, v] of counters.entries()) {
      if (v.resetAt <= now) {
        counters.delete(k);
      }
    }
  }
  const entry = counters.get(key);
  if (!entry || entry.resetAt <= now) {
    const resetAt = now + windowMs;
    if (!entry && counters.size >= memoryCapacity) return buildResult(maxRequests + 1, maxRequests, resetAt, 'memory');
    counters.set(key, { count: 1, resetAt });
    return buildResult(1, maxRequests, resetAt, 'memory');
  }

  entry.count += 1;
  return buildResult(entry.count, maxRequests, entry.resetAt, 'memory');
}

async function evaluateRedisLimit(
  key: string,
  windowMs: number,
  maxRequests: number
): Promise<RateLimitResult | null> {
  if (!isDistributedRedisConfigured()) return null;
  try {
    const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
    const bucketKey = `rl:${key}:${Math.floor(Date.now() / windowMs)}`;
    const count = await redis.incr(bucketKey);
    if (count === 1) {
      await redis.expire(bucketKey, windowSeconds);
    }
    const resetAt = (Math.floor(Date.now() / windowMs) + 1) * windowMs;
    return buildResult(count, maxRequests, resetAt, 'redis');
  } catch {
    console.warn('Distributed Redis rate-limit unavailable');
    return null;
  }
}

async function evaluatePostgresLimit(
  key: string,
  windowMs: number,
  maxRequests: number
): Promise<RateLimitResult | null> {
  if (!process.env.DATABASE_URL || process.env.NODE_ENV === 'test') return null;
  try {
    const now = Date.now();
    const bucket = Math.floor(now / windowMs);
    const dbKey = `${key}:${bucket}`;
    const resetAt = new Date((bucket + 1) * windowMs);
    const rows = await prisma.$queryRaw<Array<{ count: number; resetAt: Date }>>`
      INSERT INTO "rate_limit_counters" ("key", "count", "resetAt")
      VALUES (${dbKey}, 1, ${resetAt})
      ON CONFLICT ("key") DO UPDATE
        SET "count" = CASE
          WHEN "rate_limit_counters"."resetAt" <= NOW() THEN 1
          ELSE "rate_limit_counters"."count" + 1
        END,
        "resetAt" = CASE
          WHEN "rate_limit_counters"."resetAt" <= NOW() THEN ${resetAt}
          ELSE "rate_limit_counters"."resetAt"
        END
      RETURNING "count", "resetAt"
    `;
    const row = rows?.[0];
    if (!row) return null;
    return buildResult(Number(row.count), maxRequests, new Date(row.resetAt).getTime(), 'postgres');
  } catch {
    return null;
  }
}

export async function checkRateLimit(
  request: NextRequest,
  configOrKey: RateLimitConfig | string = rateLimitConfigs.api,
  prefixOrConfig: string | RateLimitConfig = 'api',
  authenticatedId?: string
): Promise<RateLimitResult> {
  const config: RateLimitConfig =
    typeof configOrKey === 'string'
      ? (typeof prefixOrConfig === 'object' ? prefixOrConfig : rateLimitConfigs.api)
      : configOrKey;
  const prefix =
    typeof configOrKey === 'string'
      ? configOrKey
      : typeof prefixOrConfig === 'string'
        ? prefixOrConfig
        : 'api';

  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    '127.0.0.1';
  const key = authenticatedId ? `${prefix}:user:${authenticatedId}` : config.keyGenerator ? config.keyGenerator(request) : `${prefix}:${ip.slice(0, 128)}`;
  const maxRequests = config.maxRequests ?? config.max ?? 120;
  const windowMs = config.windowMs || 60_000;

  // 1. Prefer distributed Upstash Redis when configured
  const redisResult = await evaluateRedisLimit(key, windowMs, maxRequests);
  if (redisResult) return redisResult;

  // 2. Fallback to atomic PostgreSQL rate_limit_counters table when DATABASE_URL is configured
  const pgResult = await evaluatePostgresLimit(key, windowMs, maxRequests);
  if (pgResult) return pgResult;

  // 3. Fallback to bounded in-memory counters for local/test environments
  return evaluateMemoryLimit(key, windowMs, maxRequests);
}

export const rateLimit = checkRateLimit;

export async function checkIPRateLimit(
  request: NextRequest,
  maxRequests = 60,
  windowMs = 60000
): Promise<RateLimitResult> {
  return checkRateLimit(request, { maxRequests, windowMs }, 'ip');
}

export function withRateLimit(
  handler: (req: NextRequest, ...args: unknown[]) => Promise<NextResponse> | NextResponse,
  config: RateLimitConfig = rateLimitConfigs.api
) {
  return async (req: NextRequest, ...args: unknown[]) => {
    const result = await checkRateLimit(req, config, 'route');
    if (!result.success) {
      return NextResponse.json(
        { error: config.message || 'Rate limit exceeded' },
        { status: 429, headers: result.headers }
      );
    }
    return handler(req, ...args);
  };
}
