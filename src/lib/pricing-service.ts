import { db } from '@/lib/db'
import { SUBSCRIPTION_PLANS, type SubscriptionPlan } from '@/lib/stripe'

export interface PricingPlan {
  id: string
  planType: string
  displayName: string
  description: string
  monthlyPrice: number
  yearlyPrice: number | null
  currency: string
  stripeMonthlyPriceId: string | null
  stripeYearlyPriceId: string | null
  features: {
    list: string[]
    detailed?: Record<string, any>
  }
  limits: {
    seats: number
    savedSearches: number
    aiCreditsPerMonth: number
    matchScoreCalculations: number
    documentsPerMonth: number
    apiCallsPerMonth?: number
    exportLimit?: number
  }
  isActive: boolean
  isPopular: boolean
  displayOrder: number
  metadata?: Record<string, any> | null
}

function getFallbackPlans(): PricingPlan[] {
  return (Object.keys(SUBSCRIPTION_PLANS) as SubscriptionPlan[]).map((key, index) => {
    const plan = SUBSCRIPTION_PLANS[key]
    return {
      id: plan.id,
      planType: plan.planType,
      displayName: plan.name,
      description: plan.description,
      monthlyPrice: plan.price * 100,
      yearlyPrice: plan.price > 0 ? Math.round(plan.price * 10 * 100) : 0,
      currency: 'usd',
      stripeMonthlyPriceId: plan.priceId,
      stripeYearlyPriceId: null,
      features: { list: plan.features },
      limits: {
        seats: plan.limits.seats,
        savedSearches: plan.limits.savedSearches,
        aiCreditsPerMonth: plan.limits.aiCreditsPerMonth,
        matchScoreCalculations: plan.limits.matchScoreCalculations,
        documentsPerMonth: plan.limits.documentsPerMonth,
        apiCallsPerMonth: plan.limits.apiCallsPerMonth,
        exportLimit: plan.limits.exportLimit,
      },
      isActive: true,
      isPopular: key === 'PROFESSIONAL',
      displayOrder: index,
      metadata: null,
    }
  })
}

export class PricingService {
  static async isDatabaseAvailable(): Promise<boolean> {
    if (!process.env.DATABASE_URL) return false
    try {
      await db.pricingPlan.count()
      return true
    } catch {
      return false
    }
  }

  static async getActivePlans(useFallback = true): Promise<PricingPlan[]> {
    try {
      const rows = await db.pricingPlan.findMany({
        where: { isActive: true },
        orderBy: { displayOrder: 'asc' },
      })

      if (rows.length > 0) {
        return rows.map((row: any) => ({
          id: row.id,
          planType: row.planType,
          displayName: row.displayName,
          description: row.description,
          monthlyPrice: row.monthlyPrice,
          yearlyPrice: row.yearlyPrice ?? null,
          currency: row.currency || 'usd',
          stripeMonthlyPriceId: row.stripeMonthlyPriceId ?? null,
          stripeYearlyPriceId: row.stripeYearlyPriceId ?? null,
          features: Array.isArray(row.features)
            ? { list: row.features }
            : row.features || { list: [] },
          limits: {
            seats: row.limits?.seats ?? 1,
            savedSearches: row.limits?.savedSearches ?? 10,
            aiCreditsPerMonth: row.limits?.aiCreditsPerMonth ?? 50,
            matchScoreCalculations: row.limits?.matchScoreCalculations ?? 100,
            documentsPerMonth: row.limits?.documentsPerMonth ?? row.limits?.savedSearches ?? 25,
            apiCallsPerMonth: row.limits?.apiCallsPerMonth,
            exportLimit: row.limits?.exportLimit,
          },
          isActive: row.isActive,
          isPopular: row.isPopular,
          displayOrder: row.displayOrder,
          metadata: (row.metadata as Record<string, any>) ?? null,
        }))
      }
    } catch (error) {
      if (!useFallback) throw error
    }

    if (!useFallback) {
      return []
    }
    return getFallbackPlans()
  }

  static async refreshPricingData(): Promise<PricingPlan[]> {
    return this.getActivePlans(true)
  }
}
