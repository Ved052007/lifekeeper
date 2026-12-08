import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRecordUser } from '@/lib/records/api-auth';
import { eventId, planChange, planDate } from '@/lib/readiness/contracts';
import { listReadinessEvents, readReadiness, ReadinessError, saveReadiness } from '@/lib/readiness/service';

const query = z.object({ eventId: eventId.optional(), targetDate: planDate.optional() })
  .refine(value => !value.targetDate || Boolean(value.eventId));
const headers = { 'Cache-Control': 'private, no-store' };
const reply = (data: unknown, status = 200) => NextResponse.json(data, { status, headers });

function failure(error: unknown) {
  if (error instanceof ReadinessError) return reply({ error: error.message }, error.status);
  const code = (error as { code?: string } | null)?.code;
  if (code && ['P2002', 'P2003', 'P2025', 'P2034'].includes(code)) return reply({ error: 'The event changed. Refresh and try again.' }, 409);
  console.error('Readiness plan request failed');
  return reply({ error: 'Readiness plans are temporarily unavailable.' }, 503);
}

export async function GET(request: NextRequest) {
  const { user, errorResponse } = await requireRecordUser();
  if (errorResponse) return errorResponse;
  const parsed = query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return reply({ error: 'Choose a valid event and target date.' }, 400);
  try {
    const result = parsed.data.eventId ? await readReadiness(user.organizationId, parsed.data.eventId, parsed.data.targetDate) :
      await listReadinessEvents(user.organizationId);
    return reply({ ...result, canWrite: user.role !== 'VIEWER' });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireRecordUser(true);
  if (errorResponse) return errorResponse;
  const parsed = planChange.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ error: 'Check the event details, date or preparation step.' }, 400);
  try {
    return reply(await saveReadiness(user.organizationId, parsed.data));
  } catch (error) {
    return failure(error);
  }
}
