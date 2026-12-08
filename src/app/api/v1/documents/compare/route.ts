import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRecordUser } from '@/lib/records/api-auth';
import { compareDocuments, ComparisonError, comparisonId, comparisonOptions, comparisonPair, saveComparison } from '@/lib/documents/comparisons';

const optionsQuery = z.object({ documentId: comparisonId, search: z.string().trim().max(120).default('') });
const headers = { 'Cache-Control': 'private, no-store' };

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers });
}

function failure(error: unknown) {
  if (error instanceof ComparisonError) return reply({ error: error.message }, error.status);
  const code = (error as { code?: string } | null)?.code;
  if (code === 'P2034' || code === 'P2003') return reply({ error: 'The documents changed. Refresh and try again.' }, 409);
  console.error('Document comparison operation failed');
  return reply({ error: 'Document comparison is temporarily unavailable.' }, 503);
}

export async function GET(request: NextRequest) {
  const { user, errorResponse } = await requireRecordUser();
  if (errorResponse) return errorResponse;
  const query = Object.fromEntries(request.nextUrl.searchParams);
  try {
    if ('documentId' in query) {
      const parsed = optionsQuery.safeParse(query);
      if (!parsed.success) return reply({ error: 'Choose a valid document.' }, 400);
      const result = await comparisonOptions(user.organizationId, parsed.data.documentId, parsed.data.search);
      return reply({ ...result, canSave: user.role !== 'VIEWER' });
    }
    const parsed = comparisonPair.safeParse(query);
    if (!parsed.success) return reply({ error: 'Choose two different documents.' }, 400);
    return reply(await compareDocuments(user.organizationId, parsed.data));
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireRecordUser(true);
  if (errorResponse) return errorResponse;
  const parsed = comparisonPair.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ error: 'Choose two different documents.' }, 400);
  try {
    return reply(await saveComparison(user.organizationId, parsed.data));
  } catch (error) {
    return failure(error);
  }
}
