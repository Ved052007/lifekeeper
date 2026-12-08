export type SubscriptionPlan = 'STARTER' | 'PROFESSIONAL' | 'AGENCY' | 'ENTERPRISE'

export interface PlanDefinition {
  id: string
  planType: SubscriptionPlan
  name: string
  description: string
  price: number
  priceId: string | null
  interval: 'month' | 'year'
  features: string[]
  limits: {
    seats: number
    savedSearches: number
    aiCreditsPerMonth: number
    matchScoreCalculations: number
    documentsPerMonth: number
    apiCallsPerMonth: number
    exportLimit: number
  }
}

export const SUBSCRIPTION_PLANS: Record<SubscriptionPlan, PlanDefinition> = {
  STARTER: {
    id: 'starter',
    planType: 'STARTER',
    name: 'Starter Vault',
    description: 'Essential personal life vault for core documents and policies.',
    price: 0,
    priceId: process.env.STRIPE_PRICE_STARTER || null,
    interval: 'month',
    features: [
      'Up to 100 encrypted documents',
      '10 GB personal vault storage',
      '50 AI life queries per month',
      'Basic renewal reminders',
    ],
    limits: {
      seats: 1,
      savedSearches: 10,
      aiCreditsPerMonth: 50,
      matchScoreCalculations: 100,
      documentsPerMonth: 25,
      apiCallsPerMonth: 500,
      exportLimit: 10,
    },
  },
  PROFESSIONAL: {
    id: 'professional',
    planType: 'PROFESSIONAL',
    name: 'Personal Plus',
    description: 'Full personal & household vault with unlimited reminders and AI synthesis.',
    price: 19,
    priceId: process.env.STRIPE_PRICE_PROFESSIONAL || null,
    interval: 'month',
    features: [
      'Unlimited encrypted documents',
      '50 GB personal vault storage',
      '1,000 AI life queries per month',
      'Automated policy & warranty alerts',
    ],
    limits: {
      seats: 3,
      savedSearches: 100,
      aiCreditsPerMonth: 1000,
      matchScoreCalculations: 1000,
      documentsPerMonth: 500,
      apiCallsPerMonth: 10000,
      exportLimit: 100,
    },
  },
  AGENCY: {
    id: 'agency',
    planType: 'AGENCY',
    name: 'Family Vault',
    description: 'Shared household administration for families, dependents, and estates.',
    price: 49,
    priceId: process.env.STRIPE_PRICE_AGENCY || null,
    interval: 'month',
    features: [
      'Up to 10 household members',
      '250 GB encrypted storage',
      '5,000 AI life queries per month',
      'Estate beneficiary access controls',
    ],
    limits: {
      seats: 10,
      savedSearches: 500,
      aiCreditsPerMonth: 5000,
      matchScoreCalculations: 5000,
      documentsPerMonth: 2500,
      apiCallsPerMonth: 50000,
      exportLimit: 500,
    },
  },
  ENTERPRISE: {
    id: 'enterprise',
    planType: 'ENTERPRISE',
    name: 'Private Advisory',
    description: 'Dedicated estate & wealth administration vaults with custom retention.',
    price: 149,
    priceId: process.env.STRIPE_PRICE_ENTERPRISE || null,
    interval: 'month',
    features: [
      'Unlimited household & advisor seats',
      '1 TB encrypted vault storage',
      'Unlimited AI synthesis & compliance reports',
      'Dedicated audit log retention',
    ],
    limits: {
      seats: -1,
      savedSearches: -1,
      aiCreditsPerMonth: -1,
      matchScoreCalculations: -1,
      documentsPerMonth: -1,
      apiCallsPerMonth: -1,
      exportLimit: -1,
    },
  },
}

export async function getSubscriptionPlans(): Promise<Record<SubscriptionPlan, PlanDefinition>> {
  return SUBSCRIPTION_PLANS
}

export function formatCurrency(amount: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(amount)
}
