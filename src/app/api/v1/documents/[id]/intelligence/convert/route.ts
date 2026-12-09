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
    const code = (error as { code?: string } | null)?.code;
    if (code === 'P2034') {
      return NextResponse.json({ error: 'The document or its records changed. Retry the conversion.' }, { status: 409 });
    }
    console.error('Error converting approved document to personal record:', error);

    const rawMessage = error instanceof Error ? error.message : '';
    if (rawMessage.includes('approved')) {
      return NextResponse.json({ error: rawMessage }, { status: 409 });
    }
    if (rawMessage.includes('not found') && !rawMessage.includes('Transaction not found') && !rawMessage.includes('invocation in')) {
      return NextResponse.json({ error: rawMessage }, { status: 404 });
    }
    if (code === 'P2028' || code === 'P2024' || rawMessage.includes('Transaction API error')) {
      return NextResponse.json(
        { error: 'The database transaction timed out before completing. Please try again.' },
        { status: 503 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to convert document to personal record. Please try again.' },
      { status: 500 }
    );
  }
}
