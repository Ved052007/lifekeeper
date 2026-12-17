import type Stripe from 'stripe'
import { db } from '@/lib/db'
import { stripe, isStripeConfigured } from '@/lib/stripe-server'
import { SUBSCRIPTION_PLANS, type SubscriptionPlan } from '@/lib/stripe'
import { getSubscriptionPeriod } from '@/lib/billing/subscription-period'

function mapStripeStatus(status: string): any {
  const map: Record<string, string> = {
    trialing: 'TRIALING',
    active: 'ACTIVE',
    past_due: 'PAST_DUE',
    canceled: 'CANCELED',
    unpaid: 'UNPAID',
    incomplete: 'INCOMPLETE',
    incomplete_expired: 'INCOMPLETE_EXPIRED',
    paused: 'PAUSED',
  }
  return map[status] || 'ACTIVE'
}

function resolvePlanType(subscription: Stripe.Subscription): SubscriptionPlan {
  // A portal update changes the item price but may leave old metadata in place.
  const priceId = subscription.items?.data?.[0]?.price?.id
  if (priceId) {
    for (const plan of Object.values(SUBSCRIPTION_PLANS)) {
      if (plan.priceId && plan.priceId === priceId) {
        return plan.planType
      }
    }
  }
  const metaPlan = subscription.metadata?.planType?.toUpperCase()
  if (metaPlan && Object.hasOwn(SUBSCRIPTION_PLANS, metaPlan)) return metaPlan as SubscriptionPlan
  return 'STARTER'
}

export class SubscriptionManager {
  static async getCurrentSubscription(organizationId: string) {
    return db.subscription.findFirst({
      where: {
        organizationId,
        status: { in: ['ACTIVE', 'TRIALING', 'PAST_DUE'] },
      },
      orderBy: { createdAt: 'desc' },
    })
  }

  static async syncSubscriptionToDatabase(
    subscription: Stripe.Subscription,
    organizationId: string
  ) {
    const planType = resolvePlanType(subscription)
    const plan = SUBSCRIPTION_PLANS[planType]
    const status = mapStripeStatus(subscription.status)
    const period = getSubscriptionPeriod(subscription)
    const item = subscription.items?.data?.[0]
    const priceId = item?.price?.id || plan.priceId || 'unknown'
    const customerId =
      typeof subscription.customer === 'string'
        ? subscription.customer
        : subscription.customer?.id || ''

    const saved = await db.subscription.upsert({
      where: { stripeSubscriptionId: subscription.id },
      update: {
        status,
        planType,
        stripePriceId: priceId,
        stripeCustomerId: customerId,
        currentPeriodStart: period.start,
        currentPeriodEnd: period.end,
        cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end),
        canceledAt: subscription.canceled_at
          ? new Date(subscription.canceled_at * 1000)
          : null,
        trialStart: subscription.trial_start
          ? new Date(subscription.trial_start * 1000)
          : null,
        trialEnd: subscription.trial_end
          ? new Date(subscription.trial_end * 1000)
          : null,
        amount: item?.price?.unit_amount ?? plan.price * 100,
        currency: item?.price?.currency || 'usd',
        interval: item?.price?.recurring?.interval || 'month',
        features: plan.features as any,
        limits: plan.limits as any,
        metadata: (subscription.metadata || {}) as any,
      },
      create: {
        organizationId,
        stripeSubscriptionId: subscription.id,
        stripePriceId: priceId,
        stripeCustomerId: customerId,
        planType,
        status,
        currentPeriodStart: period.start,
        currentPeriodEnd: period.end,
        cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end),
        canceledAt: subscription.canceled_at
          ? new Date(subscription.canceled_at * 1000)
          : null,
        trialStart: subscription.trial_start
          ? new Date(subscription.trial_start * 1000)
          : null,
        trialEnd: subscription.trial_end
          ? new Date(subscription.trial_end * 1000)
          : null,
        amount: item?.price?.unit_amount ?? plan.price * 100,
        currency: item?.price?.currency || 'usd',
        interval: item?.price?.recurring?.interval || 'month',
        features: plan.features as any,
        limits: plan.limits as any,
        metadata: (subscription.metadata || {}) as any,
      },
    })

    await db.organization.update({
      where: { id: organizationId },
      data: {
        planType,
        subscriptionStatus: status,
      },
    })

    return saved
  }

  static async syncAllSubscriptionsFromStripe(organizationId: string): Promise<{
    syncedCount: number
    activeSubscription: any | null
    errors: string[]
  }> {
    const errors: string[] = []
    if (!isStripeConfigured) {
      return {
        syncedCount: 0,
        activeSubscription: await this.getCurrentSubscription(organizationId),
        errors: [],
      }
    }

    const org = await db.organization.findUnique({
      where: { id: organizationId },
      select: { stripeCustomerId: true },
    })

    if (!org?.stripeCustomerId) {
      return { syncedCount: 0, activeSubscription: null, errors: [] }
    }

    let syncedCount = 0
    try {
      const list = await stripe.subscriptions.list({
        customer: org.stripeCustomerId,
        status: 'all',
        limit: 20,
      })

      for (const sub of list.data) {
        try {
          await this.syncSubscriptionToDatabase(sub, organizationId)
          syncedCount += 1
        } catch (err) {
          errors.push(err instanceof Error ? err.message : 'Sync failed')
        }
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : 'Stripe list failed')
    }

    const activeSubscription = await this.getCurrentSubscription(organizationId)
    return { syncedCount, activeSubscription, errors }
  }

  static async cleanupExistingSubscriptions(
    organizationId: string,
    stripeCustomerId?: string,
    excludeStripeSubscriptionId?: string
  ): Promise<{ canceledCount: number; cleanedSubscriptions: number; errors: string[] }> {
    const existing = await db.subscription.findMany({
      where: {
        organizationId,
        status: { in: ['ACTIVE', 'TRIALING', 'PAST_DUE'] },
        ...(excludeStripeSubscriptionId
          ? { stripeSubscriptionId: { not: excludeStripeSubscriptionId } }
          : {}),
      },
    })

    let canceledCount = 0
    const errors: string[] = []
    for (const sub of existing) {
      if (stripeCustomerId && isStripeConfigured && sub.stripeSubscriptionId) {
        try {
          await stripe.subscriptions.cancel(sub.stripeSubscriptionId)
        } catch (err) {
          errors.push(err instanceof Error ? err.message : 'Stripe cancel failed')
        }
      }

      await db.subscription.update({
        where: { id: sub.id },
        data: {
          status: 'CANCELED',
          canceledAt: new Date(),
          cancelAtPeriodEnd: true,
        },
      })
      canceledCount += 1
    }

    return { canceledCount, cleanedSubscriptions: canceledCount, errors }
  }

  static async validateSubscriptionCreation(
    organizationId: string,
    requestedPlanType: string
  ) {
    const activeSubscriptions = await db.subscription.findMany({
      where: {
        organizationId,
        status: { in: ['ACTIVE', 'TRIALING', 'PAST_DUE'] },
      },
      orderBy: { createdAt: 'desc' },
    })

    const hasActiveSubscription = activeSubscriptions.length > 0
    const existingPlan = activeSubscriptions[0]?.planType || null
    const canCreateNewSubscription =
      !hasActiveSubscription || existingPlan !== requestedPlanType

    return {
      canCreateNewSubscription,
      hasActiveSubscription,
      existingPlan,
      activeSubscriptions,
      message: hasActiveSubscription
        ? `Organization currently has an active ${existingPlan} subscription.`
        : 'Organization is eligible for a new subscription.',
    }
  }
}
