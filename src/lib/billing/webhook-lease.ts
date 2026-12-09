import type Stripe from 'stripe'

const LEASE_TTL_MS = 5 * 60 * 1000

export type WebhookLeaseResult =
  | { status: 'completed'; id: string }
  | { status: 'busy'; id: string }
  | { status: 'claimed'; id: string; startedAt: Date }

export async function claimWebhook(
  db: any,
  event: Pick<Stripe.Event, 'id' | 'type'> & { data: { object: unknown } },
  now: Date = new Date()
): Promise<WebhookLeaseResult> {
  const staleBefore = new Date(now.getTime() - LEASE_TTL_MS)

  let record: any
  if (typeof db.billingEvent?.upsert === 'function') {
    record = await db.billingEvent.upsert({
      where: { stripeEventId: event.id },
      create: {
        stripeEventId: event.id,
        eventType: event.type,
        data: event.data as any,
        processed: false,
        processingStartedAt: null,
      },
      update: {},
    })
  } else {
    const existing = await db.billingEvent.findUnique({
      where: { stripeEventId: event.id },
    })

    if (existing?.processed) {
      return { status: 'completed', id: existing.id }
    }

    if (!existing) {
      try {
        record = await db.billingEvent.create({
          data: {
            stripeEventId: event.id,
            eventType: event.type,
            data: event.data as any,
            processed: false,
            processingStartedAt: null,
          },
        })
      } catch {
        // Concurrent insert race; fall through to findUnique + conditional claim
      }
    }

    record =
      record ??
      existing ??
      (await db.billingEvent.findUnique({
        where: { stripeEventId: event.id },
      }))
  }

  if (!record) {
    throw new Error(`Unable to create or locate billing event ${event.id}`)
  }

  if (record.processed) {
    return { status: 'completed', id: record.id }
  }

  const claimed = await db.billingEvent.updateMany({
    where: {
      id: record.id,
      processed: false,
      OR: [
        { processingStartedAt: null },
        { processingStartedAt: { lt: staleBefore } },
      ],
    },
    data: {
      processingStartedAt: now,
    },
  })

  if (claimed.count === 1) {
    return { status: 'claimed', id: record.id, startedAt: now }
  }

  return { status: 'busy', id: record.id }
}
