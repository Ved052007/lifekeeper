import { db } from '@/lib/db'
import { stripe, isStripeConfigured } from '@/lib/stripe-server'

export async function cleanupOrganizationSubscriptions(
  organizationId: string,
  excludeSubscriptionIds?: string[],
  options: { dryRun?: boolean } = {}
): Promise<{
  foundCount: number
  successfulCancellations: number
  failedCancellations: number
}> {
  const subs = await db.subscription.findMany({
    where: {
      organizationId,
      status: { in: ['ACTIVE', 'TRIALING', 'PAST_DUE'] },
      ...(excludeSubscriptionIds?.length
        ? { id: { notIn: excludeSubscriptionIds } }
        : {}),
    },
    orderBy: { createdAt: 'desc' },
  })

  if (options.dryRun) {
    return {
      foundCount: subs.length,
      successfulCancellations: subs.length,
      failedCancellations: 0,
    }
  }

  let successfulCancellations = 0
  let failedCancellations = 0

  for (const sub of subs) {
    try {
      if (isStripeConfigured && sub.stripeSubscriptionId) {
        await stripe.subscriptions.cancel(sub.stripeSubscriptionId).catch(() => {})
      }
      await db.subscription.update({
        where: { id: sub.id },
        data: {
          status: 'CANCELED',
          canceledAt: new Date(),
          cancelAtPeriodEnd: true,
        },
      })
      successfulCancellations += 1
    } catch {
      failedCancellations += 1
    }
  }

  return {
    foundCount: subs.length,
    successfulCancellations,
    failedCancellations,
  }
}

export async function ensureSingleActiveSubscription(organizationId: string) {
  const active = await db.subscription.findMany({
    where: {
      organizationId,
      status: { in: ['ACTIVE', 'TRIALING', 'PAST_DUE'] },
    },
    orderBy: { createdAt: 'desc' },
  })

  if (active.length <= 1) {
    return { kept: active[0] ?? null, canceledCount: 0 }
  }

  const [kept, ...duplicates] = active
  const result = await cleanupOrganizationSubscriptions(organizationId, [kept.id])
  return { kept, canceledCount: result.successfulCancellations }
}
