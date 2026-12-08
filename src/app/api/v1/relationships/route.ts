import { NextRequest, NextResponse } from 'next/server';
import { requireRecordUser } from '@/lib/records/api-auth';
import { graphChange, graphList, graphLookup } from '@/lib/life-graph/contracts';
import { changeGraph, GraphError, readGraph, searchGraph } from '@/lib/life-graph/service';

const noStore = { 'Cache-Control': 'private, no-store' };

function failure(error: unknown) {
  if (error instanceof GraphError) return NextResponse.json({ error: error.message }, { status: error.status, headers: noStore });
  const code = (error as { code?: string } | null)?.code;
  if (code && ['P2002', 'P2003', 'P2025', 'P2034'].includes(code)) {
    return NextResponse.json({ error: 'The records changed. Refresh and try again.' }, { status: 409, headers: noStore });
  }
  console.error('Relationship operation failed');
  return NextResponse.json({ error: 'Connections are temporarily unavailable.' }, { status: 503, headers: noStore });
}

export async function GET(request: NextRequest) {
  const { user, errorResponse } = await requireRecordUser();
  if (errorResponse) return errorResponse;
  const raw = Object.fromEntries(request.nextUrl.searchParams);
  try {
    if ('id' in raw) {
      const parsed = graphList.safeParse(raw);
      if (!parsed.success) return failure(new GraphError('Choose a valid record.', 400));
      const data = await readGraph(user.organizationId, parsed.data, parsed.data.after);
      return NextResponse.json({ ...data, canWrite: user.role !== 'VIEWER' }, { headers: noStore });
    }
    const parsed = graphLookup.safeParse(raw);
    if (!parsed.success) return failure(new GraphError('Choose a valid record type and search.', 400));
    const items = await searchGraph(user.organizationId, parsed.data.kind, parsed.data.search);
    return NextResponse.json({ items }, { headers: noStore });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireRecordUser(true);
  if (errorResponse) return errorResponse;
  const parsed = graphChange.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure(new GraphError('Check the selected records and relationship type.', 400));
  try {
    return NextResponse.json(await changeGraph(user.organizationId, parsed.data), { headers: noStore });
  } catch (error) {
    return failure(error);
  }
}
