import { NextRequest, NextResponse } from 'next/server';
import { requireRecordUser } from '@/lib/records/api-auth';
import { checkRateLimit, rateLimitConfigs } from '@/lib/rate-limit';
import { getInbox, InboxError, reviewInbox } from '@/lib/inbox/service';
import { inboxReview } from '@/lib/inbox/contracts';
import { GraphError } from '@/lib/life-graph/service';

function inboxError(error: unknown) {
  if (error instanceof InboxError || error instanceof GraphError) return NextResponse.json({ error: error.message }, { status: error.status });
  if ((error as { code?: string } | null)?.code === 'P2034') {
    return NextResponse.json({ error: 'The inbox changed. Refresh and try again.' }, { status: 409 });
  }
  console.error('Inbox operation failed');
  return NextResponse.json({ error: 'The inbox is temporarily unavailable' }, { status: 503 });
}

export async function GET(request: NextRequest) {
  const { user, errorResponse } = await requireRecordUser();
  if (errorResponse) return errorResponse;
  const query = request.nextUrl.searchParams;
  const before = query.get('before') ?? undefined;
  if (before && !/^inbox_[a-f0-9]{64}$/.test(before)) return NextResponse.json({ error: 'Invalid inbox cursor' }, { status: 400 });
  try {
    return NextResponse.json({
      ...await getInbox(user.organizationId, query.get('id') ?? undefined, before),
      canWrite: user.role !== 'VIEWER',
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return inboxError(error);
  }
}

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireRecordUser(true);
  if (errorResponse) return errorResponse;
  const id = request.nextUrl.searchParams.get('id');
  const parsed = inboxReview.safeParse(await request.json().catch(() => null));
  if (!id || !parsed.success) {
    return NextResponse.json({ error: 'Check the selected records and their required fields' }, { status: 400 });
  }
  try {
    if (parsed.data.action === 'retry' && !(await checkRateLimit(request, rateLimitConfigs.ai, 'inbox-retry')).success) {
      return NextResponse.json({ error: 'Too many retries. Wait and try again.' }, { status: 429 });
    }
    return NextResponse.json(await reviewInbox(id, user.organizationId, user.id, parsed.data));
  } catch (error) {
    return inboxError(error);
  }
}
