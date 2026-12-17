import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { stripe } from '@/lib/stripe-server'
import { getSubscriptionPlans } from '@/lib/stripe'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth()

    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'Authentication required' },
        { status: 401 }
      )
    }

    const currentUser = await getCurrentUser()
    if (!currentUser?.organizationId) {
      return NextResponse.json(
        { success: false, error: 'Organization account unavailable' },
        { status: 403 }
      )
    }

    if (currentUser.organization?.deletedAt || !['OWNER', 'ADMIN'].includes(currentUser.role)) {
      return NextResponse.json({ success: false, error: 'Billing administrator access required' }, { status: 403 })
    }
    const existing = await db.subscription.findFirst({
      where: { organizationId: currentUser.organizationId, status: { in: ['ACTIVE', 'TRIALING', 'PAST_DUE'] } },
      select: { id: true },
    })
    if (existing || currentUser.organization?.stripeCustomerId) {
      return NextResponse.json({ success: false, error: 'Manage your existing customer account in Billing' }, { status: 409 })
    }

    const { priceId, planId } = await req.json()

    if (!priceId || !planId) {
      return NextResponse.json(
        { success: false, error: 'Missing priceId or planId' },
        { status: 400 }
      )
    }

    // Validate that the plan exists
    const plans = await getSubscriptionPlans();
    const plan = Object.values(plans).find(p => p.id === planId)
    if (!plan || priceId !== plan.priceId) {
      return NextResponse.json(
        { success: false, error: 'Invalid plan' },
        { status: 400 }
      )
    }

    // Create Stripe checkout session
    const session = await stripe.checkout.sessions.create({
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      mode: 'subscription',
      success_url: `${req.nextUrl.origin}/dashboard?success=true&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${req.nextUrl.origin}/?canceled=true`,
      metadata: {
        userId,
        organizationId: currentUser.organizationId,
        planId,
        planType: plan.planType,
      },
      subscription_data: {
        metadata: {
          userId,
          organizationId: currentUser.organizationId,
          planId,
          planType: plan.planType,
        },
        trial_period_days: 14, // 14-day free trial
      },
      customer_email: undefined, // Let Stripe handle this
      allow_promotion_codes: true,
    })

    return NextResponse.json({
      success: true,
      data: {
        sessionId: session.id,
        url: session.url,
      }
    })

  } catch (error) {
    console.error('Checkout error:', error)

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'An error occurred during checkout'
      },
      { status: 500 }
    )
  }
}
