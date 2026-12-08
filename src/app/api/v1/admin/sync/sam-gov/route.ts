import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';

const headers = { 'Cache-Control': 'private, no-store' };

async function retiredSync() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401, headers });
  if (user.organization?.deletedAt || !['OWNER', 'ADMIN'].includes(user.role)) {
    return NextResponse.json({ success: false, error: 'Admin access required' }, { status: 403, headers });
  }
  return NextResponse.json(
    { success: false, code: 'FEATURE_RETIRED', error: 'SAM.gov opportunity synchronization has been retired.' },
    { status: 410, headers },
  );
}
export const POST = retiredSync;
export const GET = retiredSync;
