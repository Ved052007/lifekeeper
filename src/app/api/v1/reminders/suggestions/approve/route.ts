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
      title,
      category,
      dueDate,
      reminderLeadDays,
      priority,
    });

    return NextResponse.json({ success: true, item }, { status: 201 });
  } catch (error) {
    console.error('POST /api/v1/reminders/suggestions/approve error:', error);
    const message = error instanceof Error ? error.message : 'Failed to approve suggestion';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
