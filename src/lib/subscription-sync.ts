import { db } from '@/lib/db'
import { SubscriptionManager } from '@/lib/subscription-manager'

export class SubscriptionSync {
  static async smartSync(
    organizationId: string,
    maxAgeMinutes = 5
  ): Promise<{ subscription: any | null; synced: boolean }> {
    const current = await SubscriptionManager.getCurrentSubscription(organizationId)
    if (current) {
      const ageMs = Date.now() - new Date(current.updatedAt).getTime()
      if (ageMs < maxAgeMinutes * 60 * 1000) {
        return { subscription: current, synced: false }
      }
    }

    const result = await SubscriptionManager.syncAllSubscriptionsFromStripe(organizationId)
    return {
      subscription: result.activeSubscription ?? current,
      synced: result.syncedCount > 0,
    }
  }

  static async syncAfterStripeOperation(
    organizationId: string,
    _options?: { delay?: number; backgroundSync?: boolean; retries?: number }
  ) {
    const result = await SubscriptionManager.syncAllSubscriptionsFromStripe(organizationId)
    const org = await db.organization.findUnique({
      where: { id: organizationId },
      select: { planType: true, subscriptionStatus: true },
    })
    return {
      ...result,
      organization: org,
    }
  }
}
