import { NextResponse } from 'next/server'
import { UsageTrackingService, type UsageType } from '@/lib/usage-tracking'

export async function guardUsage(
  organizationId: string | null | undefined,
  usageType: UsageType,
  quantity = 1,
  options?: { fallbackPlanType?: string | null }
): Promise<NextResponse | null> {
  if (!organizationId) {
    return NextResponse.json({ error: 'Organization unavailable' }, { status: 403 })
  }

  const check = await UsageTrackingService.checkUsageLimit(
    organizationId,
    usageType,
    quantity,
    options
  )
  if (!check.allowed) {
    return NextResponse.json(
      {
        error: check.reason || 'Usage limit exceeded',
        usageType,
        currentUsage: check.currentUsage,
        limit: check.limit,
        upgradeRequired: true,
      },
      { status: 429 }
    )
  }

  return null
}
