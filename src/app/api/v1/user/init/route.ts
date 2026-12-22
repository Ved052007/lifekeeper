import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getCurrentUser } from '@/lib/auth';

export async function POST() {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
    const user = await getCurrentUser({ throwOnError: true });
    if (!user || user.clerkId !== userId) {
      return NextResponse.json({ success: false, error: 'Account unavailable' }, { status: 403 });
    }
    return NextResponse.json({ success: true, data: { userId: user.id, organizationId: user.organizationId, organizationName: user.organization.name } },
      { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ success: false, error: 'Account lookup unavailable' }, { status: 503 });
  }
}
