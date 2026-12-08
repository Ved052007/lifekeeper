import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getCurrentUser } from '@/lib/auth';
import { canWriteRecords } from '@/lib/security/access-policy';

export async function requireRecordUser(requireWrite = false) {
  let userId: string | null = null;
  try {
    const authObj = await auth();
    userId = authObj.userId;
  } catch {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: 'Authentication unavailable' }, { status: 503 }),
    };
  }

  if (!userId) {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    };
  }

  const user = await getCurrentUser({ throwOnError: true }).catch(() => undefined);
  if (user === undefined) {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: 'Account lookup unavailable' }, { status: 503 }),
    };
  }
  if (!user || !user.organizationId) {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: 'Account unavailable' }, { status: 403 }),
    };
  }

  if (requireWrite && !canWriteRecords(user.role)) {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: 'Write permission required' }, { status: 403 }),
    };
  }

  return { user, errorResponse: null };
}
