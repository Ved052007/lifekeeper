import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRecordUser } from '@/lib/records/api-auth';
import { InsightError } from '@/lib/insights/service';
import { actionMutation, views } from '@/lib/actions/contracts';
import { ActionError, changeAction, listActions } from '@/lib/actions/service';

const query = z.object({
  view: z.enum(views).default('today'),
  page: z.coerce.number().int().min(0).max(1000).default(0),
});
const headers = { 'Cache-Control': 'private, no-store' };
const reply = (data: unknown, status = 200) => NextResponse.json(data, { status, headers });

function failure(error: unknown) {
  if (error instanceof ActionError || error instanceof InsightError) return reply({ error: error.message }, error.status);
  const code = (error as { code?: string } | null)?.code;
  if (code && ['P2003', 'P2025', 'P2034'].includes(code)) return reply({ error: 'The source changed. Refresh and try again.' }, 409);
  console.error('Action Center request failed');
  return reply({ error: 'The Action Center is temporarily unavailable.' }, 503);
}

export async function GET(request: NextRequest) {
  const { user, errorResponse } = await requireRecordUser();
  if (errorResponse) return errorResponse;
  const parsed = query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return reply({ error: 'Choose a valid action view.' }, 400);
  try {
    return reply({ ...await listActions(user.organizationId, parsed.data.view, parsed.data.page), canWrite: user.role !== 'VIEWER' });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireRecordUser(true);
  if (errorResponse) return errorResponse;
  const parsed = actionMutation.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ error: 'Choose a valid action and operation.' }, 400);
  try {
    return reply(await changeAction(user.organizationId, user.id, parsed.data));
  } catch (error) {
    return failure(error);
  }
}
