import { isInboxDocumentId } from '@/lib/inbox/contracts';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getCurrentUser } from '@/lib/auth';
import { RejectIntelligenceSchema } from '@/lib/ai/intelligence/types';
import { rejectDocumentIntelligence } from '@/lib/ai/intelligence/approval-service';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Account unavailable' }, { status: 403 });
    }

    if (user.role === 'VIEWER') {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const { id } = await params;
    if (isInboxDocumentId(id)) return NextResponse.json({ error: 'Review this document in Smart Inbox' }, { status: 409 });
    const body = await request.json().catch(() => ({}));
    const parseResult = RejectIntelligenceSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'Invalid rejection data', details: parseResult.error.flatten() },
        { status: 400 }
      );
    }

    const result = await rejectDocumentIntelligence(
      id,
      user.organizationId,
      user.id,
      parseResult.data.reason
    );

    return NextResponse.json({
      success: true,
      message: 'Document intelligence rejected',
      documentId: result.document.id,
      intelligence: result.intelligence,
    });
  } catch (error) {
    console.error('Error in POST /api/v1/documents/[id]/intelligence/reject:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
