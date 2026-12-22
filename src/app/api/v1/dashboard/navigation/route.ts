import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/db';
import { readUpcomingReminders, readVaultTotals, storageMetrics, upcomingActivity } from '@/lib/dashboard/navigation';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers });
    const user = await prisma.user.findFirst({ where: { clerkId: userId, deletedAt: null }, select: { organizationId: true, timezone: true } });
    if (!user?.organizationId) return NextResponse.json({ error: 'Account unavailable' }, { status: 403, headers });
    const [vault, reminders] = await Promise.all([readVaultTotals(user.organizationId), readUpcomingReminders(user.organizationId)]);
    return NextResponse.json({ ...storageMetrics(vault._sum.size ?? 0), upcomingActivity: upcomingActivity(reminders, user.timezone) }, { headers });
  } catch {
    return NextResponse.json({ error: 'Workspace navigation data unavailable' }, { status: 503, headers });
  }
}
