import { isInboxDocumentId } from '@/lib/inbox/contracts';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { extractDocumentIntelligence } from '@/lib/ai/intelligence/extractor';
import { saveDocumentIntelligence } from '@/lib/ai/intelligence/approval-service';
import { downloadFileWithFallback } from '@/lib/storage/path-utils';
import { fileProcessor, isLegacyOcrPlaceholder, isLikelyBinaryGarbage } from '@/lib/file-processing';
import { checkRateLimit, rateLimitConfigs } from '@/lib/rate-limit';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Account unavailable' }, { status: 403 });
    }

    const { id } = await params;
    const document = await prisma.document.findFirst({
      where: { id, organizationId: user.organizationId, deletedAt: null },
      include: {
        asset: { select: { id: true, name: true, category: true, estimatedValue: true } },
        lifeReminders: { select: { id: true, title: true, dueDate: true, status: true, priority: true } },
      },
    });

    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    const analysis = (document.analysis && typeof document.analysis === 'object')
      ? (document.analysis as Record<string, any>)
      : {};

    const intelligence = analysis.intelligence || null;

    return NextResponse.json({
      success: true,
      documentId: document.id,
      documentName: document.name,
      documentType: document.documentType,
      workflowStatus: document.workflowStatus,
      intelligence,
      hasText: Boolean(document.extractedText?.trim()),
      asset: document.asset,
      reminders: document.lifeReminders,
    });
  } catch (error) {
    console.error('Error in GET /api/v1/documents/[id]/intelligence:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Account unavailable' }, { status: 403 });
    }

    const rateLimit = await checkRateLimit(request, rateLimitConfigs.ai, 'document-intelligence');
    if (!rateLimit.success) {
      return NextResponse.json(
        { error: 'Too many extraction requests. Please try again shortly.' },
        { status: 429 }
      );
    }

    const { id } = await params;
    if (isInboxDocumentId(id)) return NextResponse.json({ error: 'Review this document in Smart Inbox' }, { status: 409 });
    const document = await prisma.document.findFirst({
      where: { id, organizationId: user.organizationId, deletedAt: null },
    });

    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    let text = document.extractedText?.trim() || '';
    if (isLikelyBinaryGarbage(text) || isLegacyOcrPlaceholder(text)) {
      text = '';
    }
    let imageBuffer: Buffer | undefined = undefined;
    let pdfBuffer: Buffer | undefined = undefined;

    // If file is an image or PDF or text was not previously cleanly extracted, read via tenant-confined storage helper
    if (document.filePath && (!text || document.mimeType.startsWith('image/') || document.mimeType === 'application/pdf')) {
      try {
        let fileBuffer: Buffer | null = null;
        const dlResult = await downloadFileWithFallback(document.filePath, user.organizationId);
        if (dlResult.data) {
          fileBuffer = Buffer.from(await dlResult.data.arrayBuffer());
        }

        if (fileBuffer) {
          if (document.mimeType.startsWith('image/')) {
            imageBuffer = fileBuffer;
          }
          if (document.mimeType === 'application/pdf') {
            pdfBuffer = fileBuffer;
          }
          if (!text) {
            const procResult = await fileProcessor.processFileWithFallback(fileBuffer, document.mimeType);
            if (
              procResult.success &&
              procResult.text &&
              !isLikelyBinaryGarbage(procResult.text) &&
              !isLegacyOcrPlaceholder(procResult.text)
            ) {
              text = procResult.text.trim();
              if (text.length > 0) {
                // Save newly extracted clean text
                await prisma.document.update({
                  where: { id: document.id },
                  data: { extractedText: text },
                });
              }
            }
          }
        }
      } catch (extractErr) {
        console.warn('File retrieval/extraction fallback failed:', extractErr);
      }
    }

    // Run Genuine Document Intelligence Extraction
    const intelligence = await extractDocumentIntelligence(
      text,
      document.name,
      document.mimeType,
      { imageBuffer, pdfBuffer }
    );

    // Persist extraction to database
    await saveDocumentIntelligence(document.id, intelligence);

    return NextResponse.json({
      success: true,
      documentId: document.id,
      intelligence,
    });
  } catch (error) {
    console.error('Error in POST /api/v1/documents/[id]/intelligence:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
