import { NextRequest, NextResponse } from 'next/server';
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
    const result = await completeReminder(user.organizationId, id);

    return NextResponse.json({
      success: true,
      item: result.reminder,
      nextRecurringInstance: result.nextRecurringInstance,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to complete reminder';
    return NextResponse.json(
      { error: message },
      { status: message.includes('not found') ? 404 : 500 }
    );
  }
}
