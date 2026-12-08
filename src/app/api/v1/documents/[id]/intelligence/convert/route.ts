import { NextRequest, NextResponse } from 'next/server';
import { requireRecordUser } from '@/lib/records/api-auth';
import { ConvertDocumentToRecordSchema } from '@/lib/records/schemas';
import { convertApprovedDocumentToRecord } from '@/lib/records/convert-document';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireRecordUser(true);
    if (errorResponse || !user) return errorResponse!;

    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const parsed = ConvertDocumentToRecordSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid record conversion payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await convertApprovedDocumentToRecord(
      id,
      user.organizationId,
      user.id,
      parsed.data
    );

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if ((error as { code?: string } | null)?.code === 'P2034') {
      return NextResponse.json({ error: 'The document or its records changed. Retry the conversion.' }, { status: 409 });
    }
    const message = error instanceof Error ? error.message : 'Failed to convert document to personal record';
    const status =
      message.includes('approved') ? 409 : message.includes('not found') ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
