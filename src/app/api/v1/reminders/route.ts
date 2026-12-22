import { NextRequest, NextResponse } from 'next/server';
import { reminderEmailConfigured } from '@/lib/reminders/email';
import { InvalidRecordLinkError } from '@/lib/records/service';
import { requireRecordUser } from '@/lib/records/api-auth';
import { CreateReminderInputSchema, ListRemindersQuerySchema } from '@/lib/reminders/types';
import { listReminders, createReminder, getUserNotificationPreferences } from '@/lib/reminders/service';

export async function GET(request: NextRequest) {
  try {
    const { user, errorResponse } = await requireRecordUser(false);
    if (errorResponse || !user) return errorResponse!;

    const url = new URL(request.url);
    const queryObj: Record<string, string> = {};
    url.searchParams.forEach((val, key) => {
      queryObj[key] = val;
    });

    const parsed = ListRemindersQuerySchema.safeParse(queryObj);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid query parameters', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await listReminders(user.organizationId, parsed.data, user.timezone);
    return NextResponse.json({ success: true, ...result, timeZone: user.timezone ?? null, emailAvailable: reminderEmailConfigured() });
  } catch {
    return NextResponse.json(
      { error: 'Failed to fetch reminders' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, errorResponse } = await requireRecordUser(true);
    if (errorResponse || !user) return errorResponse!;

    const body = await request.json().catch(() => ({}));
    const parsed = CreateReminderInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid reminder data', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (body.reminderLeadDays === undefined) {
      const preferences = await getUserNotificationPreferences(user.id, user.organizationId);
      parsed.data.reminderLeadDays = preferences.defaultLeadDays;
    }
    const item = await createReminder(user.organizationId, user.id, parsed.data, undefined, user.timezone);
    return NextResponse.json({ success: true, item }, { status: 201 });
  } catch (error) {
    if (error instanceof InvalidRecordLinkError) {
      return NextResponse.json({ error: 'One or more reminder links are unavailable.' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Failed to create reminder' }, { status: 500 });
  }
}
