import type Stripe from 'stripe'

export function getInvoiceSubscriptionId(invoice: Partial<Stripe.Invoice> & Record<string, any>): string | null {
  const direct = (invoice as any)?.subscription
  if (typeof direct === 'string' && direct) return direct
  if (direct && typeof direct === 'object' && typeof direct.id === 'string') return direct.id

  const parentSub = (invoice as any)?.parent?.subscription_details?.subscription
  if (typeof parentSub === 'string' && parentSub) return parentSub
  if (parentSub && typeof parentSub === 'object' && typeof parentSub.id === 'string') return parentSub.id

  return null
}
