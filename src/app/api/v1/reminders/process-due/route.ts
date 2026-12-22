import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';
import { requireRecordUser } from '@/lib/records/api-auth';
import { processDueReminders } from '@/lib/reminders/scheduler';

export async function POST(request: NextRequest) {
  try {
    const { user, errorResponse } = await requireRecordUser(true);
    if (errorResponse || !user) return errorResponse!;

    const body = await request.json().catch(() => null);
    const parsed = z.object({ dryRun: z.boolean().optional() }).strict().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Expected a JSON object with an optional dryRun boolean.' }, { status: 400 });
    }
    const dryRun = parsed.data.dryRun ?? false;

    const result = await processDueReminders({
      organizationId: user.organizationId,
      dryRun,
    });

    return NextResponse.json(result, { status: result.success ? 200 : 503 });
  } catch {
    return NextResponse.json(
      { error: 'Failed to process reminders' },
      { status: 500 }
    );
  }
}
