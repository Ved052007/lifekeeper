import { NextRequest, NextResponse } from 'next/server';
import { requireRecordUser } from '@/lib/records/api-auth';
import { CreateAssetSchema, parsePaginationParams } from '@/lib/records/schemas';
import { createAsset, listAssets } from '@/lib/records/service';

export async function GET(request: NextRequest) {
  try {
    const { user, errorResponse } = await requireRecordUser(false);
    if (errorResponse || !user) return errorResponse!;

    const { searchParams } = new URL(request.url);
    const pagination = parsePaginationParams(searchParams);
    const category = searchParams.get('category') || undefined;
    const hasWarranty = searchParams.get('hasWarranty') || undefined;

    const result = await listAssets(user.organizationId, {
      ...pagination,
      category,
      hasWarranty,
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error('GET /api/v1/records/assets error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load assets' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, errorResponse } = await requireRecordUser(true);
    if (errorResponse || !user) return errorResponse!;

    const body = await request.json().catch(() => ({}));
    const parsed = CreateAssetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid asset data', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const item = await createAsset(user.organizationId, user.id, parsed.data);
    return NextResponse.json({ success: true, item }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create asset';
    return NextResponse.json({ error: message }, { status: message.includes('not found') ? 400 : 500 });
  }
}
