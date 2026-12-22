import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRecordUser } from '@/lib/records/api-auth';
import { UpdateImportantDateSchema } from '@/lib/records/schemas';
import { reminderFailure } from '@/app/api/v1/reminders/[id]/failure';
import { InvalidRecordLinkError, deleteImportantDate, updateImportantDate } from '@/lib/records/service';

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
    return reminderFailure(error, 'Failed to fetch important date');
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
    const body = await request.json().catch(() => null);
    const parsed = UpdateImportantDateSchema.safeParse(body);
    if (!parsed.success || !Object.keys(parsed.data).length) {
      return NextResponse.json(
        { error: 'Invalid important date update', details: parsed.success ? undefined : parsed.error.flatten() },
        { status: 400 }
      );
    }

    const item = await updateImportantDate(user.organizationId, id, parsed.data);
    if (!item) return NextResponse.json({ error: 'Important date not found' }, { status: 404 });
    return NextResponse.json({ success: true, item });
  } catch (error) {
    if (error instanceof InvalidRecordLinkError) {
      return NextResponse.json({ error: 'Linked record unavailable' }, { status: 400 });
    }
    return reminderFailure(error, 'Failed to update important date');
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
    return reminderFailure(error, 'Failed to delete important date');
  }
}
