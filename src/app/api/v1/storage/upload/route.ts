import { randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireRecordUser } from '@/lib/records/api-auth';
import { supabaseAdmin } from '@/lib/supabase';
import { checkRateLimit, rateLimitConfigs } from '@/lib/rate-limit';
import { readBoundedForm, RequestBodyError } from '@/lib/security/request-body';
import { validStorageOrganization } from '@/lib/storage/object-key';

const maxSize = 10 * 1024 * 1024;
const formats = new Map<string, { extension: string; matches: (bytes: Buffer) => boolean }>([
  ['application/pdf', { extension: 'pdf', matches: bytes => bytes.subarray(0, 5).toString() === '%PDF-' }],
  ['application/msword', { extension: 'doc', matches: bytes => bytes.subarray(0, 8).toString('hex') === 'd0cf11e0a1b11ae1' }],
  ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', { extension: 'docx', matches: bytes => bytes.subarray(0, 4).toString('hex') === '504b0304' }],
  ['image/png', { extension: 'png', matches: bytes => bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' }],
  ['image/jpeg', { extension: 'jpg', matches: bytes => bytes.subarray(0, 3).toString('hex') === 'ffd8ff' }],
  ['image/webp', { extension: 'webp', matches: bytes => bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP' }],
]);
const imageTypes = new Set(['logo', 'banner', 'contact-profile', 'contact']);
const headers = { 'Cache-Control': 'private, no-store' };
const reject = (error: string, status: number) => NextResponse.json({ success: false, error }, { status, headers });

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireRecordUser(true);
  if (errorResponse) return errorResponse;

  try {
    if (!validStorageOrganization(user.organizationId)) return reject('Workspace unavailable', 403);
    const limit = await checkRateLimit(request, rateLimitConfigs.upload, 'attachment-upload', user.id);
    if (!limit.success) return NextResponse.json({ success: false, error: 'Too many uploads' }, { status: 429, headers: { ...headers, ...limit.headers } });
    const form = await readBoundedForm(request, maxSize + 64 * 1024);
    const file = form.get('file');
    const type = form.get('type');
    if (!(file instanceof File) || !file.size) return reject('Choose a nonempty file', 400);
    if (file.size > maxSize) return reject('File size exceeds 10 MB', 413);

    const mimeType = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
    const format = formats.get(mimeType);
    if (!format) return reject('File type not allowed', 415);
    const imageFolder = typeof type === 'string' && imageTypes.has(type) ? type : null;
    if (imageFolder && !mimeType.startsWith('image/')) return reject('Choose an image for this field', 415);
    const bytes = Buffer.from(await file.arrayBuffer());
    if (!format.matches(bytes)) return reject('File does not match its media type', 415);

    if (!supabaseAdmin) return reject('Storage unavailable', 503);
    const bucket = await supabaseAdmin.storage.getBucket('documents');
    if (bucket.error || bucket.data?.public !== false) return reject('Documents require a private storage bucket', 503);
    const folder = imageFolder ? 'images/' + imageFolder : 'docs';
    const fileName = [user.organizationId, folder, Date.now() + '_' + randomBytes(6).toString('hex') + '.' + format.extension].join('/');
    const { error } = await supabaseAdmin.storage.from('documents').upload(fileName, bytes, { contentType: mimeType });
    if (error) return reject('File upload unavailable', 503);

    return NextResponse.json({
      success: true,
      data: { fileName, originalName: file.name, url: '/api/v1/storage/download?path=' + encodeURIComponent(fileName),
        size: file.size, type: mimeType, uploadedAt: new Date().toISOString() },
      message: 'File uploaded successfully',
    }, { headers });
  } catch (error) {
    if (error instanceof RequestBodyError) return reject(error.message, error.status);
    console.warn('Attachment upload unavailable');
    return reject('File upload unavailable', 503);
  }
}