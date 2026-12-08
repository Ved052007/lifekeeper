import { NextRequest, NextResponse } from 'next/server';
import { requireRecordUser } from '@/lib/records/api-auth';
import { supabaseAdmin } from '@/lib/supabase';
import { isGenericAttachmentPath } from '@/lib/storage/attachment-path';

const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };

export async function GET(request: NextRequest) {
  const { user, errorResponse } = await requireRecordUser();
  if (errorResponse) return errorResponse;
  const path = request.nextUrl.searchParams.get('path');
  if (!path || !isGenericAttachmentPath(path, user.organizationId)) {
    return NextResponse.json({ error: 'Access denied' }, { status: 403, headers });
  }
  if (!supabaseAdmin) return NextResponse.json({ error: 'Storage unavailable' }, { status: 503, headers });

  try {
    const { data, error } = await supabaseAdmin.storage.from('documents').download(path);
    if (error || !data) return NextResponse.json({ error: 'File unavailable' }, { status: 404, headers });
    return new NextResponse(data, { headers: { ...headers, 'Content-Type': data.type || 'application/octet-stream',
      'Content-Disposition': 'attachment' } });
  } catch {
    return NextResponse.json({ error: 'Storage unavailable' }, { status: 503, headers });
  }
}