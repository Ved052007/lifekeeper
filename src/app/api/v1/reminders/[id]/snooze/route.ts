import { NextRequest, NextResponse } from 'next/server';
import { requireRecordUser } from '@/lib/records/api-auth';
import { SnoozeReminderInputSchema } from '@/lib/reminders/types';
import { snoozeReminder } from '@/lib/reminders/service';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireRecordUser(true);
    if (errorResponse || !user) return errorResponse!;

    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const parsed = SnoozeReminderInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid snooze configuration', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const item = await snoozeReminder(user.organizationId, id, parsed.data);
    if (!item) {
      return NextResponse.json({ error: 'Reminder not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, item });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to snooze reminder' },
      { status: 500 }
    );
  }
}
