import { NextRequest, NextResponse } from 'next/server';
import { requireRecordUser } from '@/lib/records/api-auth';
import { CreateReminderInputSchema, ListRemindersQuerySchema } from '@/lib/reminders/types';
import { listReminders, createReminder } from '@/lib/reminders/service';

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

    const result = await listReminders(user.organizationId, parsed.data);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error('GET /api/v1/reminders error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch reminders' },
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

    const item = await createReminder(user.organizationId, user.id, parsed.data);
    return NextResponse.json({ success: true, item }, { status: 201 });
  } catch (error) {
    console.error('POST /api/v1/reminders error:', error);
    const message = error instanceof Error ? error.message : 'Failed to create reminder';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
