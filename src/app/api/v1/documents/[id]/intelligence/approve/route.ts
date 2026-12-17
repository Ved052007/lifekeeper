import { isInboxDocumentId } from '@/lib/inbox/contracts';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getCurrentUser } from '@/lib/auth';
import { ApproveIntelligenceSchema } from '@/lib/ai/intelligence/types';
import { approveDocumentIntelligence } from '@/lib/ai/intelligence/approval-service';
import { ProcessingConflictError } from '@/lib/documents/processing-state';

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
    const parseResult = ApproveIntelligenceSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'Invalid approval data', details: parseResult.error.flatten() },
        { status: 400 }
      );
    }

    const result = await approveDocumentIntelligence(
      id,
      user.organizationId,
      user.id,
      parseResult.data
    );

    return NextResponse.json({
      success: true,
      message: result.alreadyApproved ? 'Document was already approved' : 'Document approved',
      alreadyApproved: result.alreadyApproved,
      documentId: result.document.id,
      intelligence: result.intelligence,
      createdReminder: result.createdReminder,
      createdAsset: result.createdAsset,
    });
  } catch (error) {
    if (error instanceof ProcessingConflictError) return NextResponse.json({ error: error.message }, { status: 409 });
    console.error('Error in POST /api/v1/documents/[id]/intelligence/approve:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
