import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRecordUser } from '@/lib/records/api-auth';
import { UpdateImportantDateSchema } from '@/lib/records/schemas';
import { deleteImportantDate, updateImportantDate } from '@/lib/records/service';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireRecordUser(false);
    if (errorResponse || !user) return errorResponse!;

    const { id } = await params;
    const item = await prisma.lifeReminder.findFirst({
      where: { id, organizationId: user.organizationId },
      include: {
        document: { select: { id: true, name: true, mimeType: true, documentType: true, size: true, createdAt: true } },
        asset: { select: { id: true, name: true, category: true } },
        subscription: { select: { id: true, name: true, provider: true } },
        bill: { select: { id: true, provider: true, amount: true, currency: true } },
        warranty: { select: { id: true, product: true, expirationDate: true } },
      },
    });

    if (!item) return NextResponse.json({ error: 'Important date not found' }, { status: 404 });
    return NextResponse.json({ success: true, item });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch important date' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireRecordUser(true);
    if (errorResponse || !user) return errorResponse!;

    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const parsed = UpdateImportantDateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid important date update', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const item = await updateImportantDate(user.organizationId, id, parsed.data);
    if (!item) return NextResponse.json({ error: 'Important date not found' }, { status: 404 });
    return NextResponse.json({ success: true, item });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update important date';
    return NextResponse.json({ error: message }, { status: message.includes('not found') ? 400 : 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireRecordUser(true);
    if (errorResponse || !user) return errorResponse!;

    const { id } = await params;
    const deleted = await deleteImportantDate(user.organizationId, id);
    if (!deleted) return NextResponse.json({ error: 'Important date not found' }, { status: 404 });
    return NextResponse.json({ success: true, id });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to delete important date' },
      { status: 500 }
    );
  }
}
