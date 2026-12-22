import { NextRequest, NextResponse } from 'next/server';
import { reminderFailure } from '../failure';
import { requireRecordUser } from '@/lib/records/api-auth';
import { dismissReminder } from '@/lib/reminders/service';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireRecordUser(true);
    if (errorResponse || !user) return errorResponse!;

    const { id } = await params;
    const item = await dismissReminder(user.organizationId, id, user.timezone);
    if (!item) {
      return NextResponse.json({ error: 'Reminder not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, item });
  } catch (error) {
    return reminderFailure(error, 'Failed to dismiss reminder');
  }
}
