import Stripe from 'stripe'

const secretKey = process.env.STRIPE_SECRET_KEY?.trim()

function createMissingStripeProxy(): Stripe {
  return new Proxy({} as Stripe, {
    get(_target, prop) {
      if (prop === 'then') return undefined
      return new Proxy(() => {}, {
        get() {
          return async () => {
            throw new Error('Stripe is not configured. Set STRIPE_SECRET_KEY to enable billing.')
          }
        },
        apply() {
          throw new Error('Stripe is not configured. Set STRIPE_SECRET_KEY to enable billing.')
        },
      })
    },
  })
}

export const stripe: Stripe = secretKey
  ? new Stripe(secretKey)
  : createMissingStripeProxy()

export const isStripeConfigured = Boolean(secretKey)

export const STRIPE_WEBHOOK_EVENTS = {
  CUSTOMER_SUBSCRIPTION_CREATED: 'customer.subscription.created',
  CUSTOMER_SUBSCRIPTION_UPDATED: 'customer.subscription.updated',
  CUSTOMER_SUBSCRIPTION_DELETED: 'customer.subscription.deleted',
  INVOICE_PAYMENT_SUCCEEDED: 'invoice.payment_succeeded',
  INVOICE_PAYMENT_FAILED: 'invoice.payment_failed',
  CHECKOUT_SESSION_COMPLETED: 'checkout.session.completed',
  PRODUCT_CREATED: 'product.created',
  PRODUCT_UPDATED: 'product.updated',
  PRODUCT_DELETED: 'product.deleted',
  PRICE_CREATED: 'price.created',
  PRICE_UPDATED: 'price.updated',
  PRICE_DELETED: 'price.deleted',
} as const

export type StripeWebhookEventType =
  (typeof STRIPE_WEBHOOK_EVENTS)[keyof typeof STRIPE_WEBHOOK_EVENTS]
