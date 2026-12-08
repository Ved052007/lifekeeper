import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRecordUser } from '@/lib/records/api-auth';
import { UpdateWarrantySchema } from '@/lib/records/schemas';
import { deleteWarranty, updateWarranty } from '@/lib/records/service';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireRecordUser(false);
    if (errorResponse || !user) return errorResponse!;

    const { id } = await params;
    const item = await prisma.personalWarranty.findFirst({
      where: { id, organizationId: user.organizationId },
      include: {
        receiptDocument: { select: { id: true, name: true, mimeType: true, documentType: true, size: true, createdAt: true } },
        assets: { select: { id: true, name: true, category: true, purchaseDate: true } },
        importantDates: { select: { id: true, title: true, dueDate: true, status: true }, orderBy: { dueDate: 'asc' } },
      },
    });

    if (!item) return NextResponse.json({ error: 'Warranty not found' }, { status: 404 });
    return NextResponse.json({ success: true, item });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch warranty' },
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
    const parsed = UpdateWarrantySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid warranty update', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const item = await updateWarranty(user.organizationId, id, parsed.data);
    if (!item) return NextResponse.json({ error: 'Warranty not found' }, { status: 404 });
    return NextResponse.json({ success: true, item });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update warranty';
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
    const deleted = await deleteWarranty(user.organizationId, id);
    if (!deleted) return NextResponse.json({ error: 'Warranty not found' }, { status: 404 });
    return NextResponse.json({ success: true, id });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to delete warranty' },
      { status: 500 }
    );
  }
}
