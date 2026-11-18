import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { prisma } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    let clerkUserId: string | null = null

    try {
      const authObj = await auth()
      clerkUserId = authObj.userId
    } catch {
      // In dev or sandbox environments where Clerk session isn't established
      clerkUserId = null
    }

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
    const user = await prisma.user.findUnique({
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

    if (!user || !user.organizationId) {
      return NextResponse.json({
        success: true,
        authenticated: true,
        greeting: 'Welcome back',
        userName: 'there',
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

    const orgId = user.organizationId
    const now = new Date()
    const thirtyDaysAhead = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)

    // Parallel database queries for real data
    const [
      totalDocuments,
      documentsList,
      activeSubscriptionsCount,
      activeSubscriptions,
      pendingRemindersCount,
      upcomingReminders,
      expiringWarrantiesCount,
      totalStorageAgg,
    ] = await Promise.all([
      // 1. Total active documents
      prisma.document.count({
        where: { organizationId: orgId, deletedAt: null },
      }),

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
          createdAt: true,
          workflowStatus: true,
          processing: true,
        },
      }),

      // 3. Active subscriptions count
      prisma.subscription.count({
        where: { organizationId: orgId, status: 'ACTIVE' },
      }),

      // 4. Active subscriptions list
      prisma.subscription.findMany({
        where: { organizationId: orgId, status: 'ACTIVE' },
        take: 5,
        select: {
          id: true,
          planType: true,
          status: true,
          currentPeriodStart: true,
        },
      }),

      // 5. Pending reminders
      prisma.lifeReminder.count({
        where: {
          organizationId: orgId,
          status: { in: ['UPCOMING', 'DUE_SOON'] },
        },
      }),

      // 6. Upcoming activity (sorted by due date)
      prisma.lifeReminder.findMany({
        where: {
          organizationId: orgId,
          status: { in: ['UPCOMING', 'DUE_SOON'] },
        },
        orderBy: { dueDate: 'asc' },
        take: 6,
        select: {
          id: true,
          title: true,
          description: true,
          category: true,
          dueDate: true,
          priority: true,
          status: true,
          extractedMetadata: true,
          document: {
            select: { id: true, name: true },
          },
          asset: {
            select: { id: true, name: true },
          },
        },
      }),

      // 7. Expiring warranties (documents classified under RECEIPTS_WARRANTIES or reminders)
      prisma.document.count({
        where: {
          organizationId: orgId,
          documentType: 'RECEIPTS_WARRANTIES',
          deletedAt: null,
        },
      }),

      // 8. Storage sum in bytes
      prisma.document.aggregate({
        where: { organizationId: orgId, deletedAt: null },
        _sum: { size: true },
      }),
    ])

    const totalStorageBytes = totalStorageAgg._sum.size || 0
    const totalStorageMB = (totalStorageBytes / (1024 * 1024)).toFixed(1)
    const storageLimitMB = 10 * 1024 // 10 GB default tier
    const storagePercent = Math.min(100, Math.round((totalStorageBytes / (storageLimitMB * 1024 * 1024)) * 100))

    // Calculate upcoming payments
    let upcomingPaymentsCount = 0
    let upcomingPaymentsTotal = 0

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
          dueDate: item.dueDate.toISOString(),
        })
      }
    })

    // Insight 2: Subscriptions renewal check
    if (activeSubscriptionsCount > 0) {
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

    // Insight 3: Documents uploaded with no reminders attached
    if (totalDocuments > 0 && upcomingReminders.length === 0) {
      aiInsights.push({
        id: 'vault-protection-insight',
        type: 'security',
        title: 'Documents Stored & Encrypted',
        description: `You have ${totalDocuments} document${totalDocuments > 1 ? 's' : ''} securely stored with AES-256-GCM. Set up reminders to track renewal windows.`,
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
        vaultStorageBytes: totalStorageBytes,
        vaultStorageFormatted: `${totalStorageMB} MB of 10.0 GB encrypted`,
        vaultStoragePercent: storagePercent,
      },
      upcomingActivity: upcomingReminders.map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        category: r.category,
        dueDate: r.dueDate.toISOString(),
        priority: r.priority,
        status: r.status,
        documentName: r.document?.name || null,
        assetName: r.asset?.name || null,
      })),
      recentDocuments: documentsList.map((doc) => {
        const proc = doc.processing as any
        const status = proc?.status || doc.workflowStatus || 'COMPLETED'
        return {
          id: doc.id,
          name: doc.name,
          size: doc.size,
          mimeType: doc.mimeType,
          category: doc.documentType,
          createdAt: doc.createdAt.toISOString(),
          status: typeof status === 'string' ? status.toUpperCase() : 'COMPLETED',
        }
      }),
      aiInsights,
    })
  } catch (error: any) {
    console.error('Error fetching dashboard overview:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to load dashboard overview data',
        details: error.message,
      },
      { status: 500 }
    )
  }
}
