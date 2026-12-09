type Period = { current_period_start?: unknown; current_period_end?: unknown }

export function getSubscriptionPeriod(subscription: Period & { items?: { data?: readonly Period[] } }): {
  start: Date
  end: Date
} {
  const firstItem = subscription?.items?.data?.[0]
  const rawStart =
    firstItem?.current_period_start ??
    subscription?.current_period_start
  const rawEnd =
    firstItem?.current_period_end ??
    subscription?.current_period_end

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
