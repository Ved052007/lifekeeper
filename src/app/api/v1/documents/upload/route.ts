import { auth } from '@clerk/nextjs/server';
import { DocumentType } from '@prisma/client';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { guardUsage } from '@/lib/billing/usage-guard';
import { UsageType } from '@/lib/usage-tracking';
import { checkRateLimit, rateLimitConfigs } from '@/lib/rate-limit';
import { fileUpload } from '@/lib/config/env';
import { getEffectiveMimeType, validateFile } from '@/lib/file-validation';
import { serializeDocument } from '@/lib/documents/document-response';
import { processingSnapshot } from '@/lib/documents/processing-state';
import { captureDocument, CaptureError } from '@/lib/documents/capture';
import { canAccessOrganization } from '@/lib/security/access-policy';
import { readBoundedForm, RequestBodyError } from '@/lib/security/request-body';

const privateHeaders = { 'Cache-Control': 'private, no-store' };
const metadataSchema = z.object({
  organizationId: z.string().min(1).nullable(),
  documentType: z.nativeEnum(DocumentType).nullable(),
  folderId: z.string().max(255).nullable(),
  tags: z.string().nullable(),
  name: z.string().nullable(),
});
const tagsSchema = z.array(z.string().max(100)).max(50);

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: privateHeaders });
    const user = await getCurrentUser();
    if (!user || user.deletedAt || user.organization?.deletedAt) {
      return NextResponse.json({ error: 'Account unavailable' }, { status: 403, headers: privateHeaders });
    }
    if (user.role === 'VIEWER') {
      return NextResponse.json({ error: 'Upload permission required' }, { status: 403, headers: privateHeaders });
    }
    const rateLimit = await checkRateLimit(request, rateLimitConfigs.upload, 'document-upload', user.id);
    if (!rateLimit.success) return NextResponse.json({ error: 'Please try again later' }, { status: 429, headers: privateHeaders });

    const form = await readBoundedForm(request, fileUpload.maxSize + 64 * 1024);
    const file = form.get('file');
    if (!(file instanceof File)) return NextResponse.json({ error: 'File required' }, { status: 400, headers: privateHeaders });
    const parsed = metadataSchema.safeParse({
      organizationId: form.get('organizationId'), documentType: form.get('documentType'),
      folderId: form.get('folderId'), tags: form.get('tags'), name: form.get('name'),
    });
    if (!parsed.success) return NextResponse.json({ error: 'Invalid upload metadata' }, { status: 400, headers: privateHeaders });
    const { organizationId: requestedOrg, documentType, folderId, name } = parsed.data;
    const organizationId = !requestedOrg || requestedOrg === 'default' || requestedOrg === 'null'
      ? user.organizationId : requestedOrg;
    if (!canAccessOrganization(user, organizationId)) {
      return NextResponse.json({ error: 'Access denied to organization' }, { status: 403, headers: privateHeaders });
    }
    let tags: string[] = [];
    if (parsed.data.tags) {
      try { tags = tagsSchema.parse(JSON.parse(parsed.data.tags)); }
      catch { return NextResponse.json({ error: 'Tags must be a JSON array of strings' }, { status: 400, headers: privateHeaders }); }
    }
    const validation = validateFile(file, fileUpload.maxSize);
    if (!validation.isValid) return NextResponse.json({ error: validation.error }, { status: 400, headers: privateHeaders });
    const usageError = await guardUsage(organizationId, UsageType.DOCUMENT_PROCESSING, 1, {
      fallbackPlanType: user.organization?.planType,
    });
    if (usageError) return usageError;
    const mimeType = getEffectiveMimeType(validation);
    const mode = form.get('inbox') === 'true' ? 'inbox' : 'vault';
    const result = await captureDocument({
      organizationId, uploadedById: user.id, mode, bytes: Buffer.from(await file.arrayBuffer()),
      name: (name?.trim() || file.name).slice(0, 255), mimeType, documentType: documentType ?? 'OTHER',
      folderId: folderId === 'null' ? null : folderId, tags,
    });
    const { document, duplicate } = result;
    if (mode === 'inbox') {
      return NextResponse.json({ id: document.id, duplicate }, { status: duplicate ? 200 : 202, headers: privateHeaders });
    }
    const status = processingSnapshot(document.processing).currentStatus;
    return NextResponse.json({
      document: serializeDocument(document), id: document.id, name: document.name, size: document.size,
      type: mimeType, uploadedAt: document.createdAt, status, processingStatus: status,
      url: '/api/v1/documents/' + document.id + '/download',
      message: 'Document uploaded. Processing status is available on the document.',
    }, { headers: privateHeaders });
  } catch (error) {
    if (error instanceof RequestBodyError || error instanceof CaptureError) {
      return NextResponse.json({ error: error.message }, { status: error.status, headers: privateHeaders });
    }
    console.warn('Document upload unavailable');
    return NextResponse.json({ error: 'Document upload is temporarily unavailable' }, { status: 503, headers: privateHeaders });
  }
}

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const organizationId = searchParams.get('organizationId');

    if (!organizationId) {
      return NextResponse.json(
        { error: 'Organization ID required' },
        { status: 400 }
      );
    }

    // Resolve the verified identity and require an exact tenant match.
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Account unavailable' }, { status: 403 });
    const hasAccess = canAccessOrganization(user, organizationId);

    if (!hasAccess) {
      console.error('❌ Organization access denied:', {
        userOrgId: user.organizationId,
        requestOrgId: organizationId,
        isDefault: organizationId === 'default'
      });
      return NextResponse.json(
        {
          error: 'Access denied to organization',
          details: `User belongs to organization '${user.organizationId}' but trying to access '${organizationId}'`
        },
        { status: 403 }
      );
    }

    // Get user's documents in this organization
    const documents = await prisma.document.findMany({
      where: {
        organizationId,
        uploadedById: user.id // Use internal user ID, not Clerk ID
      },
      orderBy: {
        createdAt: 'desc'
      },
      select: {
        id: true,
        name: true,
        size: true,
        mimeType: true,
        processing: true,
        createdAt: true,
        updatedAt: true,
        extractedText: true
      }
    });

    return NextResponse.json({
      documents: documents.map(doc => ({
        id: doc.id,
        name: doc.name,          // Direct field alignment
        size: doc.size,          // Direct field alignment
        type: doc.mimeType,
        status: (doc.processing as any)?.status || 'PENDING',  // Get status from processing JSON
        uploadedAt: doc.createdAt,
        processedAt: (doc.processing as any)?.completedAt || null,
        hasContent: !!doc.extractedText
      }))
    });

  } catch (error) {
    console.error('Documents list error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
