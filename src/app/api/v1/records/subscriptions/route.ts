import { NextRequest, NextResponse } from 'next/server';
import { requireRecordUser } from '@/lib/records/api-auth';
import { CreateSubscriptionSchema, parsePaginationParams } from '@/lib/records/schemas';
import { createSubscription, listSubscriptions } from '@/lib/records/service';

export async function GET(request: NextRequest) {
  try {
    const { user, errorResponse } = await requireRecordUser(false);
    if (errorResponse || !user) return errorResponse!;

    const { searchParams } = new URL(request.url);
    const pagination = parsePaginationParams(searchParams);
    const status = searchParams.get('status') || undefined;
    const billingFrequency = searchParams.get('billingFrequency') || undefined;

    const result = await listSubscriptions(user.organizationId, {
      ...pagination,
      status,
      billingFrequency,
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error('GET /api/v1/records/subscriptions error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load subscriptions' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, errorResponse } = await requireRecordUser(true);
    if (errorResponse || !user) return errorResponse!;

    const body = await request.json().catch(() => ({}));
    const parsed = CreateSubscriptionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid subscription data', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const item = await createSubscription(user.organizationId, user.id, parsed.data);
    return NextResponse.json({ success: true, item }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create subscription';
    const status = message.includes('not found') ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
