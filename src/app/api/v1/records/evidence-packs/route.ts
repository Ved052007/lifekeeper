import { NextRequest, NextResponse } from 'next/server';
import { requireRecordUser } from '@/lib/records/api-auth';
import { claimId, evidenceChange, evidenceId } from '@/lib/evidence-packs/contracts';
import { exportEvidence } from '@/lib/evidence-packs/export';
import { EvidenceError } from '@/lib/evidence-packs/redaction';
import { listEvidence, previewEvidence, readEvidence, readSelectedCopy, saveEvidence } from '@/lib/evidence-packs/service';
import { checkRateLimit } from '@/lib/rate-limit';
import { readBoundedJson, RequestBodyError } from '@/lib/security/request-body';

const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
const reply = (data: unknown, status = 200) => NextResponse.json(data, { status, headers });

function failure(error: unknown) {
  if (error instanceof EvidenceError || error instanceof RequestBodyError) return reply({ error: error.message }, error.status);
  const code = (error as { code?: string } | null)?.code;
  if (code && ['P2002', 'P2003', 'P2025', 'P2034'].includes(code)) return reply({ error: 'The evidence pack changed. Refresh and try again.' }, 409);
  console.error('Evidence pack request failed');
  return reply({ error: 'Evidence packs are temporarily unavailable.' }, 503);
}

export async function GET(request: NextRequest) {
  const { user, errorResponse } = await requireRecordUser();
  if (errorResponse) return errorResponse;
  const id = request.nextUrl.searchParams.get('collectionId');
  const parsed = claimId.nullable().safeParse(id);
  const copy = evidenceId.nullable().safeParse(request.nextUrl.searchParams.get('documentId'));
  const source = evidenceId.nullable().safeParse(request.nextUrl.searchParams.get('source'));
  if (!parsed.success || !copy.success || !source.success || ((copy.data || source.data) && !parsed.data)) return reply({ error: 'Choose a valid evidence pack.' }, 400);
  try {
    const canWrite = user.role !== 'VIEWER';
    if (parsed.data && copy.data) return reply(await readSelectedCopy(user.organizationId, parsed.data, copy.data));
    if (!parsed.data) return reply({ packs: await listEvidence(user.organizationId), canWrite });
    return reply({ ...await readEvidence(user.organizationId, parsed.data, source.data ?? undefined), canWrite });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireRecordUser(true);
  if (errorResponse) return errorResponse;
  try {
    const parsed = evidenceChange.safeParse(await readBoundedJson(request, 64 * 1024));
    if (!parsed.success) return reply({ error: 'Check the case details, evidence selection or redaction.' }, 400);
    const input = parsed.data;
    if (input.operation === 'preview') return reply(await previewEvidence(user.organizationId, input.collectionId, input.documentId, input.terms));
    if (input.operation === 'export') {
      const limit = await checkRateLimit(request, { windowMs: 60_000, maxRequests: 12 }, 'evidence-pack-export', user.id);
      if (!limit.success) return NextResponse.json({ error: 'Too many export requests. Please try again shortly.' }, { status: 429, headers: { ...headers, ...limit.headers } });
      const archive = await exportEvidence(user.organizationId, input);
      return new Response(archive, { headers: { ...headers, 'Content-Type': 'application/zip',
        'Content-Disposition': 'attachment; filename="lifekeeper-evidence-pack.zip"' } });
    }
    return reply(await saveEvidence(user.organizationId, input));
  } catch (error) {
    return failure(error);
  }
}
