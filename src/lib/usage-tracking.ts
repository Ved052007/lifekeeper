import { UsageType as PrismaUsageType } from '@prisma/client'
import { db } from '@/lib/db'
import { SUBSCRIPTION_PLANS, type SubscriptionPlan } from '@/lib/stripe'

export const UsageType = PrismaUsageType
export type UsageType = PrismaUsageType

export interface UsageCheckResult {
  allowed: boolean
  canProceed?: boolean
  currentUsage: number
  limit: number
  remainingUsage: number
  percentUsed: number
  willExceedLimit: boolean
  reason?: string
  warningMessage?: string
  upgradeMessage?: string
  isDeveloperOverride?: boolean
  planType?: string
}

export interface TrackUsageInput {
  organizationId: string
  userId?: string
  usageType: UsageType
  quantity?: number
  resourceId?: string
  resourceType?: string
  metadata?: Record<string, any>
}

function defaultMonthlyPeriod(now = new Date()): { periodStart: Date; periodEnd: Date } {
  return {
    periodStart: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0)),
    periodEnd: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 0, 0, 0)),
  }
}

function resolveQuotaByType(
  usageType: UsageType,
  readQuota: (key: string) => number
): number {
  switch (usageType) {
    case PrismaUsageType.AI_QUERY:
    case PrismaUsageType.AI_REQUESTS:
      return readQuota('aiCreditsPerMonth')
    case PrismaUsageType.DOCUMENT_PROCESSING:
      return readQuota('documentsPerMonth')
    case PrismaUsageType.API_CALL:
      return readQuota('apiCallsPerMonth')
    case PrismaUsageType.EXPORT:
      return readQuota('exportLimit')
    case PrismaUsageType.SAVED_FILTER:
    case PrismaUsageType.SAVED_SEARCH:
      return readQuota('savedSearches')
    case PrismaUsageType.USER_SEAT:
      return readQuota('seats')
    default:
      return readQuota('matchScoreCalculations')
  }
}

export class UsageTrackingService {
  static async getBillingPeriod(organizationId: string): Promise<{
    periodStart: Date
    periodEnd: Date
  }> {
    const sub = await db.subscription.findFirst({
      where: {
        organizationId,
        status: { in: ['ACTIVE', 'TRIALING', 'PAST_DUE'] },
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true, currentPeriodStart: true, currentPeriodEnd: true },
    })

    const now = new Date()
    if (sub) {
      if (!sub.currentPeriodEnd || sub.currentPeriodEnd <= now) {
        throw new Error('Subscription billing period is stale and must be synchronized')
      }
      return {
        periodStart: sub.currentPeriodStart,
        periodEnd: sub.currentPeriodEnd,
      }
    }

    return defaultMonthlyPeriod(now)
  }

  private static resolveLimitFromSubscription(
    sub: { planType?: string | null; limits?: unknown } | null | undefined,
    usageType: UsageType
  ): { limit: number; planType: string } | null {
    const rawLimits = sub?.limits as Record<string, unknown> | undefined
    if (!rawLimits || typeof rawLimits !== 'object') return null

    const planType = (sub?.planType as string) || 'STARTER'
    const readQuota = (key: string): number => {
      const val = rawLimits[key]
      return typeof val === 'number' && Number.isFinite(val) ? val : 0
    }
    return { limit: resolveQuotaByType(usageType, readQuota), planType }
  }

  private static resolvePlanDefaultLimit(
    rawPlanType: string | null | undefined,
    usageType: UsageType
  ): { limit: number; planType: string } {
    let planType: SubscriptionPlan = 'STARTER'
    if (rawPlanType && SUBSCRIPTION_PLANS && rawPlanType in SUBSCRIPTION_PLANS) {
      planType = rawPlanType as SubscriptionPlan
    }
    const plan = SUBSCRIPTION_PLANS?.[planType]
    if (!plan?.limits) {
      return { limit: 0, planType }
    }
    const limits = plan.limits as unknown as Record<string, number>
    return {
      limit: resolveQuotaByType(usageType, (key) => limits[key] ?? 0),
      planType,
    }
  }

  private static async getLimitForUsageType(
    organizationId: string,
    usageType: UsageType,
    fallbackPlanType?: string | null
  ): Promise<{ limit: number; planType: string }> {
    const sub = await db.subscription
      .findFirst({
        where: {
          organizationId,
          status: { in: ['ACTIVE', 'TRIALING', 'PAST_DUE'] },
        },
        orderBy: { createdAt: 'desc' },
        select: { planType: true, limits: true },
      })
      .catch(() => null)

    const fromSub = this.resolveLimitFromSubscription(sub, usageType)
    if (fromSub) return fromSub

    let rawPlan = fallbackPlanType ?? null
    if (!rawPlan) {
      try {
        const org = await db.organization?.findUnique?.({
          where: { id: organizationId },
          select: { planType: true },
        })
        rawPlan = org?.planType ?? null
      } catch {
        // Use starter defaults
      }
    }

    return this.resolvePlanDefaultLimit(rawPlan, usageType)
  }

  static async trackUsage(input: TrackUsageInput): Promise<void> {
    try {
      const now = new Date()
      const sub = await db.subscription
        .findFirst({
          where: {
            organizationId: input.organizationId,
            status: { in: ['ACTIVE', 'TRIALING', 'PAST_DUE'] },
          },
          orderBy: { createdAt: 'desc' },
          select: { id: true, currentPeriodStart: true, currentPeriodEnd: true },
        })
        .catch(() => null)
      const { periodStart, periodEnd } =
        sub && sub.currentPeriodEnd && sub.currentPeriodEnd > now
          ? { periodStart: sub.currentPeriodStart, periodEnd: sub.currentPeriodEnd }
          : defaultMonthlyPeriod(now)
      await db.usageRecord.create({
        data: {
          organizationId: input.organizationId,
          subscriptionId: sub?.id ?? null,
          usageType: input.usageType,
          quantity: input.quantity ?? 1,
          periodStart,
          periodEnd,
          resourceId: input.resourceId ?? null,
          resourceType: input.resourceType ?? null,
          metadata: input.metadata ?? {},
        },
      })
    } catch (error) {
      console.warn('UsageTrackingService.trackUsage fallback:', error)
    }
  }

  static async trackAIQueryUsage(
    organizationId: string,
    quantityOrResourceType: number | string = 1,
    metadataOrQuantity?: Record<string, any> | number
  ): Promise<void> {
    const isLegacySignature = typeof quantityOrResourceType === 'string'
    let quantity = 1
    let resourceType = 'ai_query'
    let metadata: Record<string, any> | undefined

    if (isLegacySignature) {
      resourceType = quantityOrResourceType
      if (typeof metadataOrQuantity === 'number') {
        // If caller passed 0 (e.g. error event), quantity is 0
        if (metadataOrQuantity === 0) {
          quantity = 0
        } else if (metadataOrQuantity > 10) {
          // If caller passed a large number (>10), it represents token count, NOT query count!
          // AI queries are measured in query credits (e.g., 50/month), not individual tokens.
          quantity = 1
          metadata = { tokens: metadataOrQuantity }
        } else {
          quantity = Math.max(1, Math.round(metadataOrQuantity))
        }
      } else if (typeof metadataOrQuantity === 'object' && metadataOrQuantity !== null) {
        metadata = metadataOrQuantity
      }
    } else {
      quantity = typeof quantityOrResourceType === 'number' ? Math.max(0, quantityOrResourceType) : 1
      if (typeof metadataOrQuantity === 'object' && metadataOrQuantity !== null) {
        metadata = metadataOrQuantity
      }
    }

    return this.trackUsage({
      organizationId,
      usageType: PrismaUsageType.AI_QUERY,
      quantity,
      resourceType,
      metadata,
    })
  }

  static async checkUsageLimit(
    organizationId: string,
    usageType: UsageType,
    quantity = 1,
    options?: { fallbackPlanType?: string | null }
  ): Promise<UsageCheckResult> {
    let limit = 0
    let planType = 'STARTER'
    let currentUsage = 0

    if (this.getBillingPeriod !== defaultGetBillingPeriod) {
      const [{ periodStart, periodEnd }, limitInfo] = await Promise.all([
        this.getBillingPeriod(organizationId),
        this.getLimitForUsageType(organizationId, usageType, options?.fallbackPlanType),
      ])
      limit = limitInfo.limit
      planType = limitInfo.planType
      try {
        const agg = await db.usageRecord.aggregate({
          where: {
            organizationId,
            usageType,
            createdAt: { gte: periodStart, lte: periodEnd },
          },
          _sum: { quantity: true },
        })
        currentUsage = agg._sum.quantity ?? 0
      } catch {
        currentUsage = 0
      }
    } else {
      const now = new Date()
      const { periodStart: defaultStart, periodEnd: defaultEnd } = defaultMonthlyPeriod(now)
      const [sub, org, defaultAgg] = await Promise.all([
        db.subscription.findFirst({
          where: {
            organizationId,
            status: { in: ['ACTIVE', 'TRIALING', 'PAST_DUE'] },
          },
          orderBy: { createdAt: 'desc' },
          select: { id: true, currentPeriodStart: true, currentPeriodEnd: true, planType: true, limits: true },
        }),
        options?.fallbackPlanType
          ? Promise.resolve(null)
          : Promise.resolve(
              db.organization?.findUnique?.({
                where: { id: organizationId },
                select: { planType: true },
              }) ?? null
            ).catch(() => null),
        db.usageRecord
          .aggregate({
            where: {
              organizationId,
              usageType,
              createdAt: { gte: defaultStart, lte: defaultEnd },
            },
            _sum: { quantity: true },
          })
          .catch(() => ({ _sum: { quantity: 0 } })),
      ])

      if (sub) {
        if (!sub.currentPeriodEnd || sub.currentPeriodEnd <= now) {
          throw new Error('Subscription billing period is stale and must be synchronized')
        }
        const fromSub = this.resolveLimitFromSubscription(sub, usageType)
        const limitInfo =
          fromSub ??
          this.resolvePlanDefaultLimit(options?.fallbackPlanType ?? org?.planType, usageType)
        limit = limitInfo.limit
        planType = limitInfo.planType

        const sameWindow =
          sub.currentPeriodStart.getTime() === defaultStart.getTime() &&
          sub.currentPeriodEnd.getTime() === defaultEnd.getTime()
        if (sameWindow) {
          currentUsage = defaultAgg?._sum?.quantity ?? 0
        } else {
          try {
            const agg = await db.usageRecord.aggregate({
              where: {
                organizationId,
                usageType,
                createdAt: { gte: sub.currentPeriodStart, lte: sub.currentPeriodEnd },
              },
              _sum: { quantity: true },
            })
            currentUsage = agg._sum.quantity ?? 0
          } catch {
            currentUsage = 0
          }
        }
      } else {
        const limitInfo = this.resolvePlanDefaultLimit(
          options?.fallbackPlanType ?? org?.planType,
          usageType
        )
        limit = limitInfo.limit
        planType = limitInfo.planType
        currentUsage = defaultAgg?._sum?.quantity ?? 0
      }
    }

    if (limit < 0) {
      return {
        allowed: true,
        canProceed: true,
        currentUsage,
        limit: -1,
        remainingUsage: -1,
        percentUsed: 0,
        willExceedLimit: false,
        isDeveloperOverride: false,
        planType,
      }
    }

    const willExceedLimit = currentUsage + quantity > limit
    const remainingUsage = Math.max(0, limit - currentUsage)
    const percentUsed = limit > 0 ? Math.min(100, Math.round((currentUsage / limit) * 100)) : 100

    return {
      allowed: !willExceedLimit,
      canProceed: !willExceedLimit,
      currentUsage,
      limit,
      remainingUsage,
      percentUsed,
      willExceedLimit,
      isDeveloperOverride: false,
      reason: willExceedLimit ? `${usageType} monthly limit (${limit}) reached` : undefined,
      warningMessage:
        percentUsed >= 80 && !willExceedLimit
          ? `You have used ${percentUsed}% of your monthly ${usageType.toLowerCase()} allowance.`
          : undefined,
      upgradeMessage: willExceedLimit
        ? 'Upgrade your Lifekeeper plan to unlock higher monthly allowances.'
        : undefined,
      planType,
    }
  }

  static async checkUsageLimitWithDetails(
    organizationId: string,
    usageType: UsageType,
    quantity = 1,
    options?: { fallbackPlanType?: string | null }
  ): Promise<UsageCheckResult> {
    return this.checkUsageLimit(organizationId, usageType, quantity, options)
  }

  static async enforceUsageLimit(
    organizationId: string,
    usageType: UsageType,
    quantity = 1
  ): Promise<UsageCheckResult> {
    return this.checkUsageLimit(organizationId, usageType, quantity)
  }

  static async getUsageSummary(
    organizationId: string,
    _period: 'current' | 'last' | 'all' = 'current'
  ) {
    const { periodStart, periodEnd } = await this.getBillingPeriod(organizationId)
    const records = await db.usageRecord
      .groupBy({
        by: ['usageType'],
        where: {
          organizationId,
          createdAt: { gte: periodStart, lte: periodEnd },
        },
        _sum: { quantity: true },
      })
      .catch(() => [])

    const totals: Record<string, number> = {
      OPPORTUNITY_MATCH: 0,
      AI_QUERY: 0,
      DOCUMENT_PROCESSING: 0,
      API_CALL: 0,
      EXPORT: 0,
      MATCH_SCORE_CALCULATION: 0,
      SAVED_SEARCH: 0,
      SAVED_FILTER: 0,
      USER_SEAT: 0,
      AI_REQUESTS: 0,
    }

    for (const row of records as Array<{ usageType: string; _sum: { quantity: number | null } }>) {
      totals[row.usageType] = row._sum.quantity ?? 0
    }

    return {
      period: {
        start: periodStart.toISOString(),
        end: periodEnd.toISOString(),
      },
      totals,
      recordCount: records.length,
    }
  }

  static async migrateUsageForPlanSwitch(
    organizationId: string,
    oldSubscriptionId: string,
    newSubscriptionId: string
  ): Promise<number> {
    const result = await db.usageRecord.updateMany({
      where: { organizationId, subscriptionId: oldSubscriptionId },
      data: { subscriptionId: newSubscriptionId },
    })
    return result.count
  }
}

const defaultGetBillingPeriod = UsageTrackingService.getBillingPeriod
