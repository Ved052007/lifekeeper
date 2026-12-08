import { NextRequest, NextResponse } from 'next/server';
import { requireRecordUser } from '@/lib/records/api-auth';
import { processDueReminders } from '@/lib/reminders/scheduler';

export async function POST(request: NextRequest) {
  try {
    const { user, errorResponse } = await requireRecordUser(true);
    if (errorResponse || !user) return errorResponse!;

    const body = await request.json().catch(() => ({}));
    const dryRun = Boolean(body.dryRun);

    const result = await processDueReminders({
      organizationId: user.organizationId,
      dryRun,
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to process reminders' },
      { status: 500 }
    );
  }
}
