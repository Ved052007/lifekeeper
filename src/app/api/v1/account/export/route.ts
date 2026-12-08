import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { db } from '@/lib/db';
import { checkRateLimit } from '@/lib/rate-limit';

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const rateLimitResult = await checkRateLimit(
      request,
      { windowMs: 60 * 1000, maxRequests: 5, message: 'Too many export requests. Please wait a minute.' },
      'account-export', userId
    );
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { success: false, error: 'Too many export requests. Please wait a minute.' },
        { status: 429, headers: rateLimitResult.headers }
      );
    }

    const user = await db.user.findUnique({
      where: { clerkId: userId, deletedAt: null },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        organizationId: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user?.organizationId || user.role === 'VIEWER') {
      return NextResponse.json({ success: false, error: 'Workspace export permission required' }, { status: 403 });
    }

    const orgId = user.organizationId;

    // Fetch all tenant data
    const [
      documents,
      subscriptions,
      bills,
      warranties,
      assets,
      reminders,
      conversations,
    ] = await Promise.all([
      db.document.findMany({
        where: { organizationId: orgId, deletedAt: null },
        select: {
          id: true,
          name: true,
          size: true,
          mimeType: true,
          documentType: true,
          summary: true,
          description: true,
          tags: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      db.personalSubscription.findMany({
        where: { organizationId: orgId },
      }),
      db.personalBill.findMany({
        where: { organizationId: orgId },
      }),
      db.personalWarranty.findMany({
        where: { organizationId: orgId },
      }),
      db.lifeAsset.findMany({
        where: { organizationId: orgId },
      }),
      db.lifeReminder.findMany({
        where: { organizationId: orgId },
      }),
      db.conversation.findMany({
        where: { organizationId: orgId, userId: user.id },
        select: {
          id: true,
          title: true,
          messages: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
    ]);

    const exportData = {
      exportMetadata: {
        exportedAt: new Date().toISOString(),
        version: '1.0.0',
        system: 'Lifekeeper Personal Vault',
        user: {
          id: user.id,
          name: `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Lifekeeper Member',
          email: user.email,
        },
      },
      vault: {
        documentsCount: documents.length,
        subscriptionsCount: subscriptions.length,
        billsCount: bills.length,
        warrantiesCount: warranties.length,
        assetsCount: assets.length,
        remindersCount: reminders.length,
        conversationsCount: conversations.length,
      },
      data: {
        documents,
        subscriptions,
        bills,
        warranties,
        assets,
        reminders,
        conversations,
      },
    };

    const filename = `lifekeeper-vault-export-${new Date().toISOString().split('T')[0]}.json`;

    return new NextResponse(JSON.stringify(exportData, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store, private',
      },
    });
  } catch {
    console.error('Data export failed');
    return NextResponse.json(
      { success: false, error: 'Export failed' },
      { status: 500 }
    );
  }
}
