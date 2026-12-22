import { NextRequest, NextResponse } from 'next/server';
import { reminderFailure } from '../failure';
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
    const body = await request.json().catch(() => null);
    const parsed = SnoozeReminderInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid snooze configuration', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const item = await snoozeReminder(user.organizationId, id, parsed.data, user.timezone);
    if (!item) {
      return NextResponse.json({ error: 'Reminder not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, item });
  } catch (error) {
    return reminderFailure(error, 'Failed to snooze reminder');
  }
}
