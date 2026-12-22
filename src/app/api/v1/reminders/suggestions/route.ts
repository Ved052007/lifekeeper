import { NextResponse } from 'next/server';
import { requireRecordUser } from '@/lib/records/api-auth';
import { getReminderSuggestions } from '@/lib/reminders/ai-suggestions';

export async function GET() {
  try {
    const { user, errorResponse } = await requireRecordUser(false);
    if (errorResponse || !user) return errorResponse!;

    const suggestions = await getReminderSuggestions(user.organizationId, user.id, user.timezone);
    return NextResponse.json({
      success: true,
      suggestions,
      count: suggestions.length,
    });
  } catch {
    return NextResponse.json(
      { error: 'Failed to generate suggestions' },
      { status: 500 }
    );
  }
}
