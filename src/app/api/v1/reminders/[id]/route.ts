import { NextRequest, NextResponse } from 'next/server';
import { reminderFailure } from './failure';
import { InvalidRecordLinkError } from '@/lib/records/service';
import { requireRecordUser } from '@/lib/records/api-auth';
import { UpdateReminderInputSchema } from '@/lib/reminders/types';
import { getReminder, updateReminder, deleteReminder } from '@/lib/reminders/service';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireRecordUser(false);
    if (errorResponse || !user) return errorResponse!;

    const { id } = await params;
    const item = await getReminder(user.organizationId, id, user.timezone);
    if (!item) {
      return NextResponse.json({ error: 'Reminder not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, item });
  } catch (error) {
    return reminderFailure(error, 'Failed to fetch reminder');
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireRecordUser(true);
    if (errorResponse || !user) return errorResponse!;

    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = UpdateReminderInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid reminder update', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const item = await updateReminder(user.organizationId, id, parsed.data, user.timezone);
    if (!item) {
      return NextResponse.json({ error: 'Reminder not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, item });
  } catch (error) {
    if (error instanceof InvalidRecordLinkError) {
      return NextResponse.json({ error: 'One or more reminder links are unavailable.' }, { status: 400 });
    }
    return reminderFailure(error, 'Failed to update reminder');
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireRecordUser(true);
    if (errorResponse || !user) return errorResponse!;

    const { id } = await params;
    const deleted = await deleteReminder(user.organizationId, id);
    if (!deleted) {
      return NextResponse.json({ error: 'Reminder not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, id });
  } catch (error) {
    return reminderFailure(error, 'Failed to delete reminder');
  }
}
