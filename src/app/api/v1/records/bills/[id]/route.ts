import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRecordUser } from '@/lib/records/api-auth';
import { UpdateBillSchema } from '@/lib/records/schemas';
import { deleteBill, updateBill } from '@/lib/records/service';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireRecordUser(false);
    if (errorResponse || !user) return errorResponse!;

    const { id } = await params;
    const item = await prisma.personalBill.findFirst({
      where: { id, organizationId: user.organizationId },
      include: {
        documents: { select: { id: true, name: true, mimeType: true, documentType: true, size: true, createdAt: true } },
        importantDates: { select: { id: true, title: true, dueDate: true, status: true }, orderBy: { dueDate: 'asc' } },
      },
    });

    if (!item) return NextResponse.json({ error: 'Bill not found' }, { status: 404 });
    return NextResponse.json({ success: true, item });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch bill' },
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
    const parsed = UpdateBillSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid bill update', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const item = await updateBill(user.organizationId, id, parsed.data);
    if (!item) return NextResponse.json({ error: 'Bill not found' }, { status: 404 });
    return NextResponse.json({ success: true, item });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update bill';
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
    const deleted = await deleteBill(user.organizationId, id);
    if (!deleted) return NextResponse.json({ error: 'Bill not found' }, { status: 404 });
    return NextResponse.json({ success: true, id });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to delete bill' },
      { status: 500 }
    );
  }
}
