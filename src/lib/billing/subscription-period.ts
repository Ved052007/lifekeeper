import type Stripe from 'stripe'

export function getSubscriptionPeriod(subscription: Partial<Stripe.Subscription> & Record<string, any>): {
  start: Date
  end: Date
} {
  const firstItem = subscription?.items?.data?.[0] as Record<string, any> | undefined
  const rawStart =
    firstItem?.current_period_start ??
    (subscription as any)?.current_period_start
  const rawEnd =
    firstItem?.current_period_end ??
    (subscription as any)?.current_period_end

  const startSec = Number(rawStart)
  const endSec = Number(rawEnd)

  if (
    rawStart === undefined ||
    rawStart === null ||
    rawEnd === undefined ||
    rawEnd === null ||
    !Number.isFinite(startSec) ||
    !Number.isFinite(endSec) ||
    startSec <= 0 ||
    endSec <= startSec
  ) {
    throw new Error('Subscription does not have a valid billing period')
  }

  return {
    start: new Date(startSec * 1000),
    end: new Date(endSec * 1000),
  }
}
