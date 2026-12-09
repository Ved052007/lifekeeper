import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { prisma } from '@/lib/db'
import { processingSnapshot } from '@/lib/documents/processing-state'
import { resolveUiCategory } from '@/lib/documents/categories'
import { readUpcomingReminders, readVaultTotals, storageMetrics, upcomingActivity } from '@/lib/dashboard/navigation'

function safeIsoDate(val: unknown): string {
  if (!val) return new Date().toISOString()
  if (val instanceof Date) return isNaN(val.getTime()) ? new Date().toISOString() : val.toISOString()
  if (typeof val === 'string') {
    const d = new Date(val)
    return isNaN(d.getTime()) ? val : d.toISOString()
  }
  return new Date().toISOString()
}

export async function GET() {
  try {
    const { userId: clerkUserId } = await auth()

    // Default zero/empty state for unauthenticated or fresh users
    if (!clerkUserId) {
      return NextResponse.json({
        success: true,
        authenticated: false,
        greeting: 'Welcome back',
        userName: 'Guest',
        overviewStats: {
          totalDocuments: 0,
          activeSubscriptions: 0,
          upcomingPayments: 0,
          upcomingPaymentsAmount: '$0.00',
          expiringWarranties: 0,
          pendingReminders: 0,
          vaultStorageBytes: 0,
          vaultStorageFormatted: '0 B / 10 GB',
          vaultStoragePercent: 0,
        },
        upcomingActivity: [],
        recentDocuments: [],
        aiInsights: [],
      })
    }

    // Query user and organization
    const user = await prisma.user.findFirst({
      where: { clerkId: clerkUserId, deletedAt: null },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        organizationId: true,
        organization: {
          select: {
            id: true,
            name: true,
            planType: true,
            subscriptionStatus: true,
          },
        },
      },
    })

    if (!user?.organizationId) {
      return NextResponse.json({ error: 'Account unavailable' }, { status: 403 })
    }

    const orgId = user.organizationId
    const now = new Date()
    const thirtyDaysAhead = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)

    // Query in parallel. Any failed read makes the overview unavailable.
    const [
      vaultTotals,
      documentsList,
      activePersonalSubscriptionsCount,
      upcomingBills,
      pendingRemindersCount,
      upcomingReminders,
      expiringWarrantiesCount,
    ] = await Promise.all([
      readVaultTotals(orgId),

      // 2. Recent 5 documents
      prisma.document.findMany({
        where: { organizationId: orgId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          name: true,
          size: true,
          mimeType: true,
          documentType: true,
          tags: true,
          createdAt: true,
          workflowStatus: true,
          processing: true,
        },
      }),

      // 3. Active personal subscriptions count
      prisma.personalSubscription.count({
        where: { organizationId: orgId, status: { in: ['ACTIVE', 'TRIAL'] } },
      }),

      // 4. Unpaid upcoming bills in next 30 days
      prisma.personalBill.aggregate({
        where: {
          organizationId: orgId,
          paymentStatus: { in: ['UPCOMING', 'DUE_SOON', 'OVERDUE'] },
          dueDate: { lte: thirtyDaysAhead },
        },
        _count: { _all: true },
        _sum: { amount: true },
      }),

      // 5. Pending reminders
      prisma.lifeReminder.count({
        where: {
          organizationId: orgId,
          status: { in: ['UPCOMING', 'DUE_SOON', 'OVERDUE'] },
        },
      }),

      // 6. Upcoming activity (sorted by due date)
      readUpcomingReminders(orgId),

      // 7. Expiring warranties (within next 60 days)
      prisma.personalWarranty.count({
        where: {
          organizationId: orgId,
          expirationDate: {
            gte: now,
            lte: new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000),
          },
        },
      }),

    ])

    const activeSubscriptionsCount = activePersonalSubscriptionsCount

    const totalDocuments = vaultTotals._count._all

    // Calculate upcoming payments from unpaid PersonalBill records + payment reminders
    let upcomingPaymentsCount = upcomingBills._count._all
    let upcomingPaymentsTotal = upcomingBills._sum.amount ?? 0

    if (upcomingPaymentsCount === 0 && Array.isArray(upcomingReminders)) {
      upcomingReminders.forEach((reminder) => {
        if (reminder.category === 'TAXES_FINANCE' || reminder.category === 'INSURANCE') {
          upcomingPaymentsCount += 1
          const meta = reminder.extractedMetadata as any
          if (meta && typeof meta.amount === 'number') {
            upcomingPaymentsTotal += meta.amount
          } else if (meta && typeof meta.premium === 'number') {
            upcomingPaymentsTotal += meta.premium
          }
        }
      })
    }

    // Synthesize real AI insights derived strictly from user data
    const aiInsights: Array<{
      id: string
      type: 'warranty' | 'subscription' | 'payment' | 'coverage' | 'security'
      title: string
      description: string
      priority: 'high' | 'medium' | 'info'
      actionLabel?: string
      actionHref?: string
      dueDate?: string
    }> = []

    // Insight 1: Check approaching reminder deadlines (< 14 days)
    if (Array.isArray(upcomingReminders)) {
      upcomingReminders.forEach((item) => {
        const daysUntilDue = Math.ceil((new Date(item.dueDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
        if (daysUntilDue <= 14 && daysUntilDue >= 0) {
          aiInsights.push({
            id: `reminder-${item.id}`,
            type: item.category === 'TAXES_FINANCE' ? 'payment' : 'coverage',
            title: `${item.title} due soon`,
            description: `Scheduled for ${new Date(item.dueDate).toLocaleDateString()} (${daysUntilDue === 0 ? 'Due today' : `${daysUntilDue} days remaining`}).`,
            priority: daysUntilDue <= 3 ? 'high' : 'medium',
            actionLabel: 'View Details',
            actionHref: '/reminders',
            dueDate: safeIsoDate(item.dueDate),
          })
        }
      })
    }

    if (user.organization?.subscriptionStatus === 'ACTIVE') {
      aiInsights.push({
        id: 'active-subscription-insight',
        type: 'subscription',
        title: 'Active Vault Subscription',
        description: `Your ${user.organization?.planType || 'Professional'} subscription is active and protecting your life assets.`,
        priority: 'info',
        actionLabel: 'Manage Plan',
        actionHref: '/subscriptions',
      })
    }

    // Documents uploaded with no reminders attached
    if (totalDocuments > 0 && Array.isArray(upcomingReminders) && upcomingReminders.length === 0) {
      aiInsights.push({
        id: 'vault-protection-insight',
        type: 'security',
        title: 'Documents without upcoming reminders',
        description: `You have ${totalDocuments} document${totalDocuments > 1 ? 's' : ''} in your vault. Set up reminders to track renewal windows.`,
        priority: 'info',
        actionLabel: 'Schedule Reminder',
        actionHref: '/reminders',
      })
    }

    // User greeting logic
    const currentHour = now.getHours()
    let timeGreeting = 'Good morning'
    if (currentHour >= 12 && currentHour < 18) {
      timeGreeting = 'Good afternoon'
    } else if (currentHour >= 18) {
      timeGreeting = 'Good evening'
    }

    const userName = user.firstName || (user.email ? user.email.split('@')[0] : 'there')

    return NextResponse.json({
      success: true,
      authenticated: true,
      greeting: `${timeGreeting}, ${userName}`,
      userName,
      overviewStats: {
        totalDocuments,
        activeSubscriptions: activeSubscriptionsCount,
        upcomingPayments: upcomingPaymentsCount,
        upcomingPaymentsAmount: upcomingPaymentsTotal > 0 ? `$${upcomingPaymentsTotal.toLocaleString()}` : 'None pending',
        expiringWarranties: expiringWarrantiesCount,
        pendingReminders: pendingRemindersCount,
        ...storageMetrics(vaultTotals._sum.size ?? 0),
      },
      upcomingActivity: upcomingActivity(upcomingReminders),
      recentDocuments: Array.isArray(documentsList)
        ? documentsList.map((doc) => {
            const status = processingSnapshot(doc.processing).currentStatus
            return {
              id: doc.id,
              name: doc.name,
              size: doc.size,
              mimeType: doc.mimeType,
              category: resolveUiCategory(doc.documentType, doc.tags),
              createdAt: safeIsoDate(doc.createdAt),
              status,
            }
          })
        : [],
      aiInsights,
    })
  } catch {
    return NextResponse.json({ error: 'Dashboard overview unavailable' }, { status: 503 })
  }
}
