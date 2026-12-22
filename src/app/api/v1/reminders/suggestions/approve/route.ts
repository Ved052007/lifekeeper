import { NextRequest, NextResponse } from 'next/server';
import { requireRecordUser } from '@/lib/records/api-auth';
import { ApproveSuggestionInputSchema } from '@/lib/reminders/types';
import { approveReminderSuggestion } from '@/lib/reminders/ai-suggestions';

export async function POST(request: NextRequest) {
  try {
    const { user, errorResponse } = await requireRecordUser(true);
    if (errorResponse || !user) return errorResponse!;

    const body = await request.json().catch(() => ({}));
    const parsed = ApproveSuggestionInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid suggestion approval payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { suggestionId, title, category, dueDate, reminderLeadDays, priority } = parsed.data;
    const item = await approveReminderSuggestion(user.organizationId, user.id, {
      suggestionId,
      channels: parsed.data.channels,
      title,
      category,
      dueDate,
      reminderLeadDays,
      priority,
    }, user.timezone);

    return NextResponse.json({ success: true, item }, { status: 201 });
  } catch (error) {
    if ((error instanceof Error && error.message === 'AI suggestion not found or already scheduled/dismissed') ||
        (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002')) {
      return NextResponse.json({ error: 'This suggestion changed or is already scheduled. Refresh suggestions.' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Unable to approve the reminder. Try again.' }, { status: 500 });
  }
}
