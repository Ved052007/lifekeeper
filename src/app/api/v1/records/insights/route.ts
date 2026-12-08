import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRecordUser } from '@/lib/records/api-auth';
import { reviewInsight } from '@/lib/insights/contracts';
import { InsightError, readInsights, setInsightStatus } from '@/lib/insights/service';

const query = z.object({
  view: z.enum(['active', 'reviewed']).default('active'),
  page: z.coerce.number().int().min(0).max(1000).default(0),
});
const headers = { 'Cache-Control': 'private, no-store' };
const reply = (data: unknown, status = 200) => NextResponse.json(data, { status, headers });

function failure(error: unknown) {
  if (error instanceof InsightError) return reply({ error: error.message }, error.status);
  console.error('Workspace insight operation failed');
  return reply({ error: 'Insights are temporarily unavailable.' }, 503);
}

export async function GET(request: NextRequest) {
  const { user, errorResponse } = await requireRecordUser();
  if (errorResponse) return errorResponse;
  const parsed = query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return reply({ error: 'Invalid insight view.' }, 400);
  try {
    const result = await readInsights(user.organizationId, parsed.data.view === 'reviewed', parsed.data.page);
    return reply({ ...result, canWrite: user.role !== 'VIEWER' });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireRecordUser(true);
  if (errorResponse) return errorResponse;
  const parsed = reviewInsight.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ error: 'Choose a valid insight and review status.' }, 400);
  try {
    await setInsightStatus(user.organizationId, parsed.data);
    return reply({ success: true });
  } catch (error) {
    return failure(error);
  }
}
