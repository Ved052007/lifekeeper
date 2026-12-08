import { NextRequest, NextResponse } from 'next/server';
import { requireRecordUser } from '@/lib/records/api-auth';
import { CreateImportantDateSchema, parsePaginationParams } from '@/lib/records/schemas';
import { createImportantDate, listImportantDates } from '@/lib/records/service';

export async function GET(request: NextRequest) {
  try {
    const { user, errorResponse } = await requireRecordUser(false);
    if (errorResponse || !user) return errorResponse!;

    const { searchParams } = new URL(request.url);
    const pagination = parsePaginationParams(searchParams);
    const status = searchParams.get('status') || undefined;
    const priority = searchParams.get('priority') || undefined;
    const category = searchParams.get('category') || undefined;

    const result = await listImportantDates(user.organizationId, {
      ...pagination,
      status,
      priority,
      category,
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error('GET /api/v1/records/important-dates error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load important dates' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, errorResponse } = await requireRecordUser(true);
    if (errorResponse || !user) return errorResponse!;

    const body = await request.json().catch(() => ({}));
    const parsed = CreateImportantDateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid important date data', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const item = await createImportantDate(user.organizationId, user.id, parsed.data);
    return NextResponse.json({ success: true, item }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create important date';
    return NextResponse.json({ error: message }, { status: message.includes('not found') ? 400 : 500 });
  }
}
