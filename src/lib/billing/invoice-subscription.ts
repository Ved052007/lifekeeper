type SubscriptionReference = string | { id: string } | null
type InvoiceReferences = {
  subscription?: SubscriptionReference
  parent?: { subscription_details?: { subscription?: SubscriptionReference } | null } | null
}

export function getInvoiceSubscriptionId(invoice: InvoiceReferences): string | null {
  const direct = invoice?.subscription
  if (typeof direct === 'string' && direct) return direct
  if (direct && typeof direct === 'object' && typeof direct.id === 'string') return direct.id

  const parentSub = invoice?.parent?.subscription_details?.subscription
  if (typeof parentSub === 'string' && parentSub) return parentSub
  if (parentSub && typeof parentSub === 'object' && typeof parentSub.id === 'string') return parentSub.id

  return null
}
