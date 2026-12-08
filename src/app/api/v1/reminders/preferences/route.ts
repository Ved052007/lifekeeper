import { NextRequest, NextResponse } from 'next/server';
import { requireRecordUser } from '@/lib/records/api-auth';
import { NotificationPreferencesSchema } from '@/lib/reminders/types';
import {
  getUserNotificationPreferences,
  updateUserNotificationPreferences,
} from '@/lib/reminders/service';

export async function GET() {
  try {
    const { user, errorResponse } = await requireRecordUser(false);
    if (errorResponse || !user) return errorResponse!;

    const preferences = await getUserNotificationPreferences(user.id, user.organizationId);
    return NextResponse.json({ success: true, preferences });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch preferences' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { user, errorResponse } = await requireRecordUser(true);
    if (errorResponse || !user) return errorResponse!;

    const body = await request.json().catch(() => ({}));
    const parsed = NotificationPreferencesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid preferences payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const preferences = await updateUserNotificationPreferences(
      user.id,
      user.organizationId,
      parsed.data
    );
    return NextResponse.json({ success: true, preferences });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update preferences' },
      { status: 500 }
    );
  }
}
