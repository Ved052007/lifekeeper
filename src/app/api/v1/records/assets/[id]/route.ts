import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRecordUser } from '@/lib/records/api-auth';
import { UpdateAssetSchema } from '@/lib/records/schemas';
import { deleteAsset, updateAsset } from '@/lib/records/service';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireRecordUser(false);
    if (errorResponse || !user) return errorResponse!;

    const { id } = await params;
    const item = await prisma.lifeAsset.findFirst({
      where: { id, organizationId: user.organizationId },
      include: {
        receiptDocument: { select: { id: true, name: true, mimeType: true, documentType: true, size: true, createdAt: true } },
        warranty: {
          select: {
            id: true,
            product: true,
            manufacturer: true,
            warrantyDuration: true,
            expirationDate: true,
            receiptDocumentId: true,
          },
        },
        documents: { select: { id: true, name: true, mimeType: true, documentType: true, size: true, createdAt: true } },
        reminders: { select: { id: true, title: true, dueDate: true, status: true }, orderBy: { dueDate: 'asc' } },
      },
    });

    if (!item) return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
    return NextResponse.json({ success: true, item });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch asset' },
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
    const parsed = UpdateAssetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid asset update', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const item = await updateAsset(user.organizationId, id, parsed.data);
    if (!item) return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
    return NextResponse.json({ success: true, item });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update asset';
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
    const deleted = await deleteAsset(user.organizationId, id);
    if (!deleted) return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
    return NextResponse.json({ success: true, id });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to delete asset' },
      { status: 500 }
    );
  }
}
