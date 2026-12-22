import { NextRequest, NextResponse } from 'next/server';
import { reminderFailure } from '../failure';
import { requireRecordUser } from '@/lib/records/api-auth';
import { completeReminder } from '@/lib/reminders/service';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireRecordUser(true);
    if (errorResponse || !user) return errorResponse!;

    const { id } = await params;
    const result = await completeReminder(user.organizationId, id, user.timezone);

    return NextResponse.json({
      success: true,
      item: result.reminder,
      nextRecurringInstance: result.nextRecurringInstance,
    });
  } catch (error) {
    return reminderFailure(error, 'Failed to complete reminder');
  }
}
