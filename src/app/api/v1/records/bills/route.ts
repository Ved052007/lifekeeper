import { NextRequest, NextResponse } from 'next/server';
import { requireRecordUser } from '@/lib/records/api-auth';
import { CreateBillSchema, parsePaginationParams } from '@/lib/records/schemas';
import { createBill, listBills } from '@/lib/records/service';

export async function GET(request: NextRequest) {
  try {
    const { user, errorResponse } = await requireRecordUser(false);
    if (errorResponse || !user) return errorResponse!;

    const { searchParams } = new URL(request.url);
    const pagination = parsePaginationParams(searchParams);
    const paymentStatus = searchParams.get('paymentStatus') || undefined;
    const billingFrequency = searchParams.get('billingFrequency') || undefined;

    const result = await listBills(user.organizationId, {
      ...pagination,
      paymentStatus,
      billingFrequency,
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error('GET /api/v1/records/bills error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load bills' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, errorResponse } = await requireRecordUser(true);
    if (errorResponse || !user) return errorResponse!;

    const body = await request.json().catch(() => ({}));
    const parsed = CreateBillSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid bill data', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const item = await createBill(user.organizationId, user.id, parsed.data);
    return NextResponse.json({ success: true, item }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create bill';
    return NextResponse.json({ error: message }, { status: message.includes('not found') ? 400 : 500 });
  }
}
