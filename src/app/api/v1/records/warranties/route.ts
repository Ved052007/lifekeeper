import { NextRequest, NextResponse } from 'next/server';
import { requireRecordUser } from '@/lib/records/api-auth';
import { CreateWarrantySchema, parsePaginationParams } from '@/lib/records/schemas';
import { createWarranty, listWarranties } from '@/lib/records/service';

export async function GET(request: NextRequest) {
  try {
    const { user, errorResponse } = await requireRecordUser(false);
    if (errorResponse || !user) return errorResponse!;

    const { searchParams } = new URL(request.url);
    const pagination = parsePaginationParams(searchParams);
    const expiryStatus = searchParams.get('expiryStatus') || undefined;

    const result = await listWarranties(user.organizationId, {
      ...pagination,
      expiryStatus,
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error('GET /api/v1/records/warranties error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load warranties' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, errorResponse } = await requireRecordUser(true);
    if (errorResponse || !user) return errorResponse!;

    const body = await request.json().catch(() => ({}));
    const parsed = CreateWarrantySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid warranty data', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const item = await createWarranty(user.organizationId, user.id, parsed.data);
    return NextResponse.json({ success: true, item }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create warranty';
    return NextResponse.json({ error: message }, { status: message.includes('not found') ? 400 : 500 });
  }
}
