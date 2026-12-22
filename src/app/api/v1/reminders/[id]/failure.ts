import { NextResponse } from 'next/server';

export function reminderFailure(error: unknown, fallback: string) {
  if (error instanceof Error && error.message === 'Reminder not found') {
    return NextResponse.json({ error: 'Reminder not found' }, { status: 404 });
  }
  if (error instanceof Error && error.message === 'Reopen this reminder before snoozing it.') {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }
  if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2025') {
    return NextResponse.json({ error: 'This reminder changed. Refresh and try again.' }, { status: 409 });
  }
  return NextResponse.json({ error: fallback }, { status: 500 });
}
