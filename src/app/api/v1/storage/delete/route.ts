import { NextRequest, NextResponse } from 'next/server';
import { requireRecordUser } from '@/lib/records/api-auth';
import { supabaseAdmin } from '@/lib/supabase';
import { isGenericAttachmentPath } from '@/lib/storage/attachment-path';
import { readBoundedJson, RequestBodyError } from '@/lib/security/request-body';

const headers = { 'Cache-Control': 'private, no-store' };
const reject = (error: string, status: number) => NextResponse.json({ success: false, error }, { status, headers });
const stringValue = (value: unknown) => typeof value === 'string' ? value : '';

function attachmentFromUrl(value: string) {
  if (!value) return '';
  const url = new URL(value, 'https://lifekeeper.local');
  if (url.pathname === '/api/v1/storage/download') return url.searchParams.get('path') ?? '';
  const prefix = /^\/storage\/v1\/object\/(?:public|sign)\/documents\//;
  return prefix.test(url.pathname) ? decodeURIComponent(url.pathname.replace(prefix, '')) : '';
}

async function remove(request: NextRequest) {
  const { user, errorResponse } = await requireRecordUser(true);
  if (errorResponse) return errorResponse;

  try {
    const params = request.nextUrl.searchParams;
    let path = params.get('filePath') || params.get('path') || '';
    let url = params.get('url') || '';
    if (!path && !url && request.body) {
      const body = await readBoundedJson(request, 8 * 1024) as Record<string, unknown> | null;
      path = stringValue(body?.filePath) || stringValue(body?.path);
      url = stringValue(body?.url) || stringValue(body?.fileUrl);
    }
    if (!path && !url) return reject('Choose an attachment to delete', 400);
    const key = path || attachmentFromUrl(url);
    if (!isGenericAttachmentPath(key, user.organizationId)) return reject('Access denied for this attachment', 403);
    if (!supabaseAdmin) return reject('Storage unavailable', 503);
    const { error } = await supabaseAdmin.storage.from('documents').remove([key]);
    if (error) return reject('File deletion unavailable', 503);
    return NextResponse.json({ success: true, message: 'File deleted successfully' }, { headers });
  } catch (error) {
    if (error instanceof RequestBodyError) return reject(error.message, error.status);
    if (error instanceof URIError || error instanceof TypeError && error.message === 'Invalid URL') return reject('Invalid attachment URL', 400);
    console.warn('Attachment deletion unavailable');
    return reject('File deletion unavailable', 503);
  }
}

export async function DELETE(request: NextRequest) { return remove(request); }
export async function POST(request: NextRequest) { return remove(request); }