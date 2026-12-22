import { NextRequest, NextResponse } from 'next/server';
import { reminderFailure } from '../failure';
import { requireRecordUser } from '@/lib/records/api-auth';
import { reopenReminder } from '@/lib/reminders/service';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireRecordUser(true);
    if (errorResponse || !user) return errorResponse!;

    const { id } = await params;
    const item = await reopenReminder(user.organizationId, id, user.timezone);
    if (!item) {
      return NextResponse.json({ error: 'Reminder not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, item });
  } catch (error) {
    return reminderFailure(error, 'Failed to reopen reminder');
  }
}
