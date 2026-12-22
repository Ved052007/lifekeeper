import type { Prisma, WorkflowStatus } from '@prisma/client';
import { processingSnapshot } from '@/lib/documents/processing-state';
import { isInboxDocumentId } from '@/lib/inbox/contracts';
import { DocumentUpdateSchema } from '@/lib/documents/update-schema';
import { serializeDocument } from '@/lib/documents/document-response';
import { DocumentRevisionError, updateDocumentRevisions } from '@/lib/documents/revisions';
import { readBoundedJson, RequestBodyError } from '@/lib/security/request-body';
import { defaultEmbeddingService } from '@/lib/ai/services/embedding-service';
import { defaultVectorSearchCache } from '@/lib/ai/services/vector-search-cache';
import { canAccessDocument } from '@/lib/security/access-policy';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';
import { supabaseAdmin } from '@/lib/supabase';
import { AddEntitiesSchema } from '@/lib/validation/document-sections';
import { randomUUID } from 'crypto';
import { workspaceObjectKey } from '@/lib/storage/object-key';
import { removeWorkspaceLocalUpload } from '@/lib/local-storage';
import { crudAuditLogger } from '@/lib/audit/crud-audit-logger';
import { getClientIP } from '@/lib/audit/middleware';

/**
 * @swagger
 * /api/v1/documents/{id}:
 *   get:
 *     summary: Get a single document by ID
 *     description: Retrieves complete document information including metadata and AI data
 *     tags: [Documents]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Document ID to retrieve
 *     responses:
 *       200:
 *         description: Document retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                 name:
 *                   type: string
 *                 folderId:
 *                   type: string
 *                   nullable: true
 *                 type:
 *                   type: string
 *                 size:
 *                   type: number
 *                 mimeType:
 *                   type: string
 *                 filePath:
 *                   type: string
 *                 uploadDate:
 *                   type: string
 *                 lastModified:
 *                   type: string
 *                 updatedBy:
 *                   type: string
 *                 isEditable:
 *                   type: boolean
 *                 aiData:
 *                   type: object
 *       404:
 *         description: Document not found
 *       500:
 *         description: Internal server error
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { clerkId: userId, deletedAt: null, organization: { deletedAt: null } },
      select: { organizationId: true }
    });

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { id: documentId } = await params;

    // Find the document
    const document = await prisma.document.findFirst({
      where: {
        id: documentId,
        organizationId: user.organizationId,
        deletedAt: null
      },
      include: {
        folder: {
          select: {
            id: true,
            name: true,
            color: true
          }
        },
        uploadedBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        },
        asset: {
          select: {
            id: true,
            name: true,
            category: true,
            estimatedValue: true
          }
        },
        lifeReminders: {
          select: {
            id: true,
            title: true,
            dueDate: true,
            status: true,
            priority: true
          }
        }
      }
    });

    if (!document) {
      return NextResponse.json(
        { error: 'Document not found' },
        { status: 404 }
      );
    }

    const formattedDocument = serializeDocument(document);

    // Log document access for audit trail
    try {
      await crudAuditLogger.logDocumentOperation(
        'READ',
        document.id,
        document.name,
        formattedDocument.type || 'unknown',
        null,
        {
          documentId: document.id,
          status: ((document.processing as any)?.currentStatus || 'PENDING'),
          folderId: document.folderId
        },
        {
          endpoint: `/api/v1/documents/${documentId}`,
          method: 'GET',
          userAgent: request.headers.get('user-agent'),
          ipAddress: getClientIP(request),
          isConfidential: document.securityClassification !== 'PUBLIC',
          fileSize: document.size,
          hasAnalysis: !!formattedDocument.analysis
        }
      );
    } catch {
      console.error('Document access audit write failed');
      // Don't fail the request
    }

    return NextResponse.json(formattedDocument, { headers: { 'Cache-Control': 'private, no-store' } });

  } catch {
    console.error('Document lookup failed');
    return NextResponse.json(
      { error: 'Failed to fetch document' },
      { status: 500 }
    );
  }
}

/**
 * @swagger
 * /api/v1/documents/{id}:
 *   put:
 *     summary: Update a document
 *     description: Updates document information such as name, folder location, metadata
 *     tags: [Documents]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Document ID to update
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 example: "Updated Document Name.pdf"
 *               folderId:
 *                 type: string
 *                 nullable: true
 *                 example: "folder_123"
 *               metadata:
 *                 type: object
 *                 properties:
 *                   tags:
 *                     type: array
 *                     items:
 *                       type: string
 *                     example: ["important", "contract"]
 *     responses:
 *       200:
 *         description: Document updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 document:
 *                   $ref: '#/components/schemas/Document'
 *       400:
 *         description: Bad request - invalid input
 *       401:
 *         description: Unauthorized - user not authenticated
 *       403:
 *         description: Forbidden - user doesn't have access to this document
 *       404:
 *         description: Document not found
 *       500:
 *         description: Internal server error
 */
export async function PUT(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  return PATCH(request, context);
}

/**
 * @swagger
 * /api/v1/documents/{id}:
 *   patch:
 *     summary: Unified document update endpoint
 *     description: |
 *       Update any section of a document through a unified API. This endpoint replaces multiple separate endpoints
 *       for entities, permissions, sharing, analysis, etc. Use query parameters to specify the section
 *       and action to perform.
 *     tags: [Documents]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Document ID to update
 *       - in: query
 *         name: section
 *         required: false
 *         schema:
 *           type: string
 *           enum: [content, entities, sharing, analysis, revisions]
 *         description: |
 *           Document section to update. If not provided, performs legacy field updates.
 *           - content: Document sections, tables, images
 *           - entities: Extracted entities
 *           - sharing: Permissions, shares, comments
 *           - analysis: Contract and compliance analysis
 *           - revisions: Version history
 *       - in: query
 *         name: action
 *         required: false
 *         schema:
 *           type: string
 *           enum: [replace, add, update, remove, add_permission, remove_permission, create_share, update_share, delete_share]
 *         description: |
 *           Specific action to perform on the section.
 *           - replace: Replace entire section
 *           - add: Add new items to section
 *           - update: Update existing items
 *           - remove: Remove items from section
 *           - add_permission: Add user permission
 *           - remove_permission: Remove user permission
 *           - create_share: Create share link
 *           - update_share: Update share settings
 *           - delete_share: Delete share link
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             oneOf:
 *               - title: Legacy Update
 *                 type: object
 *                 description: Legacy document field updates (name, tags, etc.)
 *                 properties:
 *                   name:
 *                     type: string
 *                     example: "Updated Document Name.pdf"
 *                   tags:
 *                     type: array
 *                     items:
 *                       type: string
 *                     example: ["important", "contract"]
 *               - title: Section Update
 *                 type: object
 *                 description: JSON field section update
 *                 required: [section, data]
 *                 properties:
 *                   section:
 *                     type: string
 *                     enum: [content, entities, sharing, analysis, revisions]
 *                   action:
 *                     type: string
 *                     enum: [replace, add, update, remove, add_permission, remove_permission, create_share, update_share, delete_share]
 *                   data:
 *                     type: object
 *                     description: Section-specific data based on section type
 *               - title: Add Permission
 *                 type: object
 *                 required: [section, action, data]
 *                 properties:
 *                   section:
 *                     type: string
 *                     enum: [sharing]
 *                   action:
 *                     type: string
 *                     enum: [add_permission]
 *                   data:
 *                     type: object
 *                     properties:
 *                       permission:
 *                         type: object
 *                         properties:
 *                           userId:
 *                             type: string
 *                             example: "user_456"
 *                           permission:
 *                             type: string
 *                             enum: [READ, WRITE, DELETE, SHARE, COMMENT]
 *                             example: "READ"
 *                           expiresAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2024-12-31T23:59:59Z"
 *               - title: Create Share
 *                 type: object
 *                 required: [section, action, data]
 *                 properties:
 *                   section:
 *                     type: string
 *                     enum: [sharing]
 *                   action:
 *                     type: string
 *                     enum: [create_share]
 *                   data:
 *                     type: object
 *                     properties:
 *                       share:
 *                         type: object
 *                         properties:
 *                           expiresAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2024-12-31T23:59:59Z"
 *                           allowDownload:
 *                             type: boolean
 *                             default: true
 *                           allowPreview:
 *                             type: boolean
 *                             default: true
 *                           trackViews:
 *                             type: boolean
 *                             default: true
 *                           password:
 *                             type: string
 *                             example: "secretpassword"
 *               - title: Update Entities
 *                 type: object
 *                 required: [section, data]
 *                 properties:
 *                   section:
 *                     type: string
 *                     enum: [entities]
 *                   action:
 *                     type: string
 *                     enum: [replace, add]
 *                     default: replace
 *                   data:
 *                     type: object
 *                     properties:
 *                       entities:
 *                         type: array
 *                         items:
 *                           type: object
 *                           properties:
 *                             type:
 *                               type: string
 *                               enum: [PERSON, ORGANIZATION, LOCATION, DATE, MONEY, MISC]
 *                             value:
 *                               type: string
 *                             confidence:
 *                               type: number
 *                               minimum: 0
 *                               maximum: 1
 *                             startOffset:
 *                               type: number
 *                             endOffset:
 *                               type: number
 *                         example:
 *                           - type: "PERSON"
 *                             value: "John Doe"
 *                             confidence: 0.95
 *                             startOffset: 100
 *                             endOffset: 108
 *     responses:
 *       200:
 *         description: Document updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Document section updated successfully"
 *                 document:
 *                   $ref: '#/components/schemas/Document'
 *                 updated:
 *                   type: object
 *                   properties:
 *                     section:
 *                       type: string
 *                       example: "entities"
 *                     action:
 *                       type: string
 *                       example: "replace"
 *                     timestamp:
 *                       type: string
 *                       format: date-time
 *       400:
 *         description: Bad request - invalid input or unsupported section/action
 *       401:
 *         description: Unauthorized - user not authenticated
 *       403:
 *         description: Forbidden - insufficient permissions for requested action
 *       404:
 *         description: Document not found
 *       500:
 *         description: Internal server error
 */
type ArchiveSource = {
  workflowStatus: WorkflowStatus;
  sharing: Prisma.JsonValue;
  processing: Prisma.JsonValue;
};

function archiveFields(document: ArchiveSource) {
  const processing = jsonObject(document.processing);
  if (document.workflowStatus !== 'ARCHIVED') processing.beforeArchive = document.workflowStatus;
  return {
    workflowStatus: 'ARCHIVED' as const,
    sharing: jsonInput({ ...jsonObject(document.sharing), share: null }),
    processing: jsonInput(processing),
  };
}

function restoreFields(document: ArchiveSource & { id: string; analysis: Prisma.JsonValue }) {
  const processing = jsonObject(document.processing);
  const previous = processing.beforeArchive;
  delete processing.beforeArchive;
  // Older archives have no saved state. Completed Inbox items must be reviewable.
  const review = jsonObject(jsonObject(document.analysis).intelligence).reviewStatus;
  let workflowStatus: WorkflowStatus = 'DRAFT';
  if (previous === 'APPROVED' || previous === 'REJECTED' || previous === 'REVIEW' || previous === 'DRAFT') {
    workflowStatus = previous;
  } else if (review === 'APPROVED' || review === 'REJECTED') {
    workflowStatus = review;
  } else if (isInboxDocumentId(document.id) && processingSnapshot(processing).currentStatus === 'COMPLETED') {
    workflowStatus = 'REVIEW';
  }
  return {
    workflowStatus, deletedAt: null,
    processing: jsonInput(processing),
    sharing: jsonInput({ ...jsonObject(document.sharing), share: null }),
  };
}

function archiveBusy(document: ArchiveSource) {
  return ['QUEUED', 'PROCESSING', 'VECTORIZING'].includes(processingSnapshot(document.processing).currentStatus);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth()

    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { id: documentId } = await params
    const body = await readBoundedJson(request, 4 * 1024 * 1024)
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'Invalid document update' }, { status: 400 })
    }
    const url = new URL(request.url)
    const section = url.searchParams.get('section')
    const action = url.searchParams.get('action')

    // Get user info
    const user = await prisma.user.findUnique({
      where: { clerkId: userId, deletedAt: null, organization: { deletedAt: null } },
      select: { id: true, organizationId: true, role: true }
    })

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'User not found' },
        { status: 404 }
      )
    }

    // Get existing document to verify access
    const existingDocument = await prisma.document.findUnique({
      where: { id: documentId },
      select: {
        id: true,
        organizationId: true,
        uploadedById: true, deletedAt: true, workflowStatus: true, updatedAt: true,
        name: true,
        tags: true,
        documentType: true,
        description: true,
        content: true,
        entities: true,
        sharing: true,
        processing: true,
        analysis: true,
        embeddings: true,
        revisions: true
      }
    })

    if (!existingDocument) {
      return NextResponse.json(
        { success: false, error: 'Document not found' },
        { status: 404 }
      )
    }

    const isRestoreRequest = !section && 'restore' in body && body.restore === true && existingDocument.workflowStatus === 'ARCHIVED';
    const accessDoc = isRestoreRequest ? { ...existingDocument, deletedAt: null } : existingDocument;

    // Verify user has access to the document's organization
    if (!canAccessDocument(user, accessDoc, section === 'sharing' ? 'SHARE' : 'WRITE')) {
      return NextResponse.json(
        { success: false, error: 'Access denied' },
        { status: 403 }
      )
    }

    if (section === 'sharing' && ['ARCHIVED', 'REJECTED'].includes(existingDocument.workflowStatus)) {
      return NextResponse.json({ error: 'Restore the document before sharing it.' }, { status: 409 });
    }

    // Capture generations, job state and evidence come from workers and reviewed extraction.
    const input = jsonObject(body);
    const data = jsonObject(input.data ?? body);
    const legacy = jsonObject(input.aiData);
    const contentInputs = [input.content, legacy.content, ...(section === 'content' ? [data] : [])];
    const analysisInputs = [input.analysis, legacy.analysis, ...(section === 'analysis' ? [data] : [])];
    if (section === 'processing' || section === 'embeddings' ||
        'processing' in input || 'embeddings' in input ||
        contentInputs.some(value => 'capture' in jsonObject(value)) ||
        analysisInputs.some(value => 'intelligence' in jsonObject(value) || 'intelligenceReview' in jsonObject(value)) ||
        (jsonObject(existingDocument.content).capture && contentInputs.some(value => 'extractedText' in jsonObject(value)))) {
      return NextResponse.json({ success: false, error: 'Use document review or reprocess the file to change extraction data.' }, { status: 400 });
    }

    // Check if this is a section-based update (unified API)
    if (section) {
      return await handleSectionUpdate({
        documentId,
        section,
        action,
        body,
        user,
        existingDocument
      })
    }

    const parsed = DocumentUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid document update', details: parsed.error.flatten() }, { status: 400 });
    }
    const updates = parsed.data;
    const archiving = updates.workflowStatus === 'ARCHIVED' && !updates.restore;
    if (updates.restore && !isRestoreRequest) {
      return NextResponse.json({ error: 'Only archived documents can be restored.' }, { status: 409 });
    }
    if (archiving && archiveBusy(existingDocument)) {
      return NextResponse.json({ error: 'Wait for document processing to finish before archiving.' }, { status: 409 });
    }
    if (existingDocument.workflowStatus === 'ARCHIVED' && updates.workflowStatus && !archiving && !updates.restore) {
      return NextResponse.json({ error: 'Use restore to leave the archive.' }, { status: 409 });
    }
    if (updates.folderId !== undefined && updates.folderId !== null) {
      const folder = await prisma.folder.findFirst({ where: { id: updates.folderId, organizationId: user.organizationId, deletedAt: null } });
      if (!folder) return NextResponse.json({ success: false, error: 'Target folder not found' }, { status: 404 });
    }
    const updateData: Prisma.DocumentUpdateInput = {
      ...(updates.name !== undefined && { name: updates.name }),
      ...(updates.tags !== undefined && { tags: updates.tags }),
      ...(updates.documentType !== undefined && { documentType: updates.documentType as any }),
      ...(updates.description !== undefined && { description: updates.description }),
      ...(updates.workflowStatus !== undefined && { workflowStatus: updates.workflowStatus }),
      ...((updates.workflowStatus === 'REJECTED' || existingDocument.workflowStatus === 'REJECTED') && {
        sharing: jsonInput({ ...jsonObject(existingDocument.sharing), share: null }),
      }),
      ...(archiving && archiveFields(existingDocument)),
      ...(updates.restore && restoreFields(existingDocument)),
      ...(updates.folderId !== undefined && { folder: updates.folderId === null ? { disconnect: true } : { connect: { id: updates.folderId } } }),
      updatedAt: new Date(),
      lastModified: new Date(),
    };
    const currentContent = jsonObject(existingDocument.content);
    const currentAnalysis = jsonObject(existingDocument.analysis);
    if (updates.content) updateData.content = jsonInput({ ...currentContent, ...updates.content });
    if (updates.analysis || updates.contractAnalysis) {
      updateData.analysis = jsonInput({
        ...currentAnalysis, ...updates.analysis,
        ...(updates.contractAnalysis && { contract: { ...jsonObject(currentAnalysis.contract), ...updates.contractAnalysis } }),
      });
    }
    if (updates.entities !== undefined) {
      const supplied = Array.isArray(updates.entities) ? updates.entities : updates.entities.entities;
      const previous = jsonObject(existingDocument.entities);
      const previousEntities = Array.isArray(previous.entities) ? previous.entities : [];
      updateData.entities = jsonInput({
        ...previous,
        entities: supplied.map(entity => ({
          ...jsonObject(previousEntities.find((previous: any) => previous.id === entity.id)), ...entity,
          id: entity.id || jsonObject(previousEntities.find((previous: any) => previous.id === entity.id)).id || randomUUID(),
          text: entity.text ?? entity.value ?? '',
          confidence: entity.confidence ?? null,
          startOffset: entity.startOffset ?? 0,
          endOffset: entity.endOffset ?? 0,
          context: entity.context ?? null,
          metadata: entity.metadata ?? null,
        })),
        totalCount: supplied.length,
      });
    }
    // Compatibility input is mapped to existing columns, never to the removed aiData column.
    if (updates.aiData) {
      const legacyContent = jsonObject(updates.aiData.content);
      const legacyStructure = jsonObject(updates.aiData.structure);
      if (typeof legacyContent.extractedText === 'string') updateData.extractedText = legacyContent.extractedText;
      if (typeof legacyContent.summary === 'string') updateData.summary = legacyContent.summary;
      if (Array.isArray(legacyStructure.sections) && updates.source !== 'processing') {
        updateData.content = jsonInput({ ...currentContent, sections: legacyStructure.sections });
      }
      const legacyAnalysis = jsonObject(updates.aiData.analysis);
      if (Object.keys(legacyAnalysis).length) updateData.analysis = jsonInput({ ...currentAnalysis, ...legacyAnalysis, ...updates.analysis });
    }
    await prisma.document.update({
      where: { id: documentId, updatedAt: existingDocument.updatedAt },
      data: updateData,
    });
    if (archiving || updates.restore) defaultVectorSearchCache.clear();

    // Fetch the complete updated document to return (same as GET endpoint)
    const completeDocument = await prisma.document.findUnique({
      where: { id: documentId },
      include: {
        folder: { select: { id: true, name: true } },
        uploadedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        // All deprecated models moved to JSON fields:
        // complianceCheck -> analysis.compliance
        // extractedEntities -> entities.entities
        // documentChunks -> content.chunks (deprecated)
        // sections -> content.sections
        // tables -> content.tables
        // images -> content.images
      }
    })

    if (!completeDocument) {
      throw new Error('Document not found after update')
    }

    const transformedDocument = serializeDocument(completeDocument);

    // Log document update for audit trail
    try {
      await crudAuditLogger.logDocumentOperation(
        'UPDATE',
        documentId,
        transformedDocument.name,
        transformedDocument.type || 'unknown',
        existingDocument, // Previous data
        transformedDocument, // Current data
        {
          endpoint: `/api/v1/documents/${documentId}`,
          method: 'PATCH',
          userAgent: request.headers.get('user-agent'),
          ipAddress: getClientIP(request),
          section: section || 'general',
          action: action || 'update',
          changedFields: Object.keys(updateData),
          isConfidential: transformedDocument.securityClassification !== 'PUBLIC'
        }
      );
    } catch {
      console.error('Document update audit write failed');
      // Don't fail the request
    }

    return NextResponse.json({
      success: true,
      document: transformedDocument
    })

  } catch (caughtError) {
    if ((caughtError as { code?: string } | null)?.code === 'P2025') {
      return NextResponse.json({ error: 'Document changed. Refresh and retry.' }, { status: 409 });
    }
    if (caughtError instanceof RequestBodyError) {
      return NextResponse.json({ success: false, error: caughtError.message }, { status: caughtError.status })
    }
    console.error('Document update failed')
    return NextResponse.json(
      { success: false, error: 'Failed to update document' },
      { status: 500 }
    )
  }
}

// Section update handler for unified API
async function handleSectionUpdate({
  documentId,
  section,
  action,
  body,
  user,
  existingDocument
}: {
  documentId: string
  section: string
  action: string | null
  body: any
  user: { id: string; organizationId: string }
  existingDocument: any
}) {

  // Permission checks based on section
  const hasPermission = await checkSectionPermission(section, action, user, existingDocument)
  if (!hasPermission.allowed) {
    return NextResponse.json(
      { success: false, error: hasPermission.error },
      { status: 403 }
    )
  }

  let message = ''
  const timestamp = new Date().toISOString()

  try {
    switch (section) {
      case 'entities':
        await updateEntitiesSection(documentId, body, action, existingDocument.updatedAt)
        message = `Entities ${action || 'updated'} successfully`
        break

      case 'sharing':
        await updateSharingSection(documentId, body, action, user)
        message = `Sharing ${action || 'updated'} successfully`
        break

      case 'content':
        await updateContentSection(documentId, body, action, existingDocument.updatedAt)
        message = `Content ${action || 'updated'} successfully`
        break

      case 'analysis':
        await updateAnalysisSection(documentId, body, action, existingDocument.updatedAt)
        message = `Analysis ${action || 'updated'} successfully`
        break

      case 'revisions':
        await updateDocumentRevisions(documentId, user.organizationId, action, body)
        message = `Revisions ${action || 'updated'} successfully`
        break

      default:
        return NextResponse.json(
          { success: false, error: `Unsupported section: ${section}` },
          { status: 400 }
        )
    }

    // Fetch the complete updated document
    const updatedDocument = await fetchCompleteDocument(documentId)

    return NextResponse.json({
      success: true,
      message,
      document: updatedDocument,
      updated: {
        section,
        action: action || 'update',
        timestamp
      }
    })

  } catch (caughtError) {
    if (caughtError instanceof DocumentRevisionError) {
      return NextResponse.json({ success: false, error: caughtError.message }, { status: caughtError.status });
    }
    if ((caughtError as { code?: string } | null)?.code === 'P2025') {
      return NextResponse.json({ success: false, error: 'Document changed. Refresh and retry.' }, { status: 409 });
    }
    if (section === 'revisions' && (caughtError as { code?: string } | null)?.code === 'P2034') {
      return NextResponse.json({ success: false, error: 'Document revisions changed. Retry the update.' }, { status: 409 });
    }
    console.error('Document section update failed')
    return NextResponse.json(
      { success: false, error: 'Failed to update document section' },
      { status: 500 }
    )
  }
}

// Permission checking function
async function checkSectionPermission(
  section: string,
  action: string | null,
  user: { id: string; organizationId: string },
  document: any
): Promise<{ allowed: boolean; error?: string }> {
  const permission = section === 'sharing' ? 'SHARE' : 'WRITE';
  return canAccessDocument(user, document, permission)
    ? { allowed: true }
    : { allowed: false, error: `${permission} permission required` };
}

// Section update implementations
async function updateEntitiesSection(documentId: string, body: any, action: string | null, updatedAt: Date) {
  const validation = AddEntitiesSchema.safeParse({
    section: 'entities',
    action: action || 'replace',
    data: { entities: body.entities || body.data?.entities || [] }
  })

  if (!validation.success) {
    throw new Error(`Invalid entities data: ${JSON.stringify(validation.error.format())}`)
  }

  const { entities } = validation.data.data
  const existingDocument = await prisma.document.findUnique({
    where: { id: documentId },
    select: { entities: true }
  })

  let updatedEntities
  if (action === 'add') {
    const currentEntities = (existingDocument?.entities as any)?.entities || []
    updatedEntities = { entities: [...currentEntities, ...entities] }
  } else {
    updatedEntities = { entities }
  }

  await prisma.document.update({
    where: { id: documentId, updatedAt, deletedAt: null },
    data: {
      entities: updatedEntities,
      updatedAt: new Date()
    }
  })

  return updatedEntities
}

async function updateSharingSection(documentId: string, body: any, action: string | null, user: { id: string; organizationId: string }) {
  const existingDocument = await prisma.document.findUnique({
    where: { id: documentId },
    select: { sharing: true, updatedAt: true }
  })

  if (!existingDocument) throw new Error('Document not found');
  const currentSharing = (existingDocument.sharing as any) || {
    permissions: [],
    share: null,
    shareViews: [],
    comments: []
  }

  switch (action) {
    case 'add_permission':
      const permissionData = body.data?.permission || body.permission
      if (!permissionData || !['READ', 'WRITE', 'DELETE', 'SHARE'].includes(permissionData.permission)) throw new Error('Valid permission data required');
      const recipient = await prisma.user.findFirst({ where: { id: permissionData.userId, organizationId: user.organizationId, deletedAt: null } });
      if (!recipient) throw new Error('Recipient must belong to this organization');

      const newPermission = {
        id: `perm_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        userId: permissionData.userId,
        permission: permissionData.permission,
        grantedBy: user.id,
        grantedAt: new Date().toISOString(),
        expiresAt: permissionData.expiresAt || null
      }

      currentSharing.permissions.push(newPermission)
      break

    case 'remove_permission':
      const permissionId = body.data?.permissionId || body.permissionId
      currentSharing.permissions = currentSharing.permissions.filter((p: any) => p.id !== permissionId)
      break

    case 'create_share':
    case 'update_share':
    case 'delete_share':
      throw new Error('Use the document /share endpoint to manage share links');

    default:
      throw new Error('Specify add_permission or remove_permission');
  }

  await prisma.document.update({
    where: { id: documentId, updatedAt: existingDocument.updatedAt, deletedAt: null, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] } },
    data: {
      sharing: currentSharing,
      updatedAt: new Date()
    }
  })

  return currentSharing
}

async function updateContentSection(documentId: string, body: any, action: string | null, updatedAt: Date) {
  const existingDocument = await prisma.document.findUnique({
    where: { id: documentId },
    select: { content: true }
  })

  const currentContent = (existingDocument?.content as any) || {
    sections: [],
    tables: [],
    images: []
  }

  if (action === 'add') {
    const addData = body.data || body
    if (addData.sections) currentContent.sections.push(...addData.sections)
    if (addData.tables) currentContent.tables.push(...addData.tables)
    if (addData.images) currentContent.images.push(...addData.images)
  } else {
    // Replace entire content section
    Object.assign(currentContent, body.data || body)
  }

  await prisma.document.update({
    where: { id: documentId, updatedAt, deletedAt: null },
    data: {
      content: currentContent,
      updatedAt: new Date()
    }
  })

  return currentContent
}

async function updateAnalysisSection(documentId: string, body: any, action: string | null, updatedAt: Date) {
  const existingDocument = await prisma.document.findUnique({
    where: { id: documentId },
    select: { analysis: true }
  })

  const currentAnalysis = (existingDocument?.analysis as any) || {
    contract: null,
    compliance: null
  }

  // Replace or merge analysis data
  Object.assign(currentAnalysis, body.data || body)

  await prisma.document.update({
    where: { id: documentId, updatedAt, deletedAt: null },
    data: {
      analysis: currentAnalysis,
      updatedAt: new Date()
    }
  })

  return currentAnalysis
}

// Helper to fetch complete document for response
async function fetchCompleteDocument(documentId: string) {
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    include: {
      folder: { select: { id: true, name: true } },
      uploadedBy: { select: { id: true, firstName: true, lastName: true, email: true } }
    }
  })

  if (!document) throw new Error('Document not found after update')

  return serializeDocument(document);
}

/**
 * @swagger
 * /api/v1/documents/{id}:
 *   delete:
 *     summary: Delete a document
 *     description: Permanently deletes a document from storage and database
 *     tags: [Documents]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Document ID to delete
 *     responses:
 *       200:
 *         description: Successfully deleted document
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Document deleted successfully
 *       401:
 *         description: Unauthorized - user not authenticated
 *       403:
 *         description: Forbidden - user doesn't have access to this document
 *       404:
 *         description: Document not found
 *       500:
 *         description: Internal server error
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: documentId } = await params;

    // Get user info
    const user = await prisma.user.findUnique({
      where: { clerkId: userId, deletedAt: null, organization: { deletedAt: null } },
      select: { id: true, organizationId: true, role: true }
    });

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // Get document and verify access
    const document = await prisma.document.findUnique({
      where: { id: documentId },
      select: {
        id: true,
        organizationId: true,
        uploadedById: true, sharing: true, deletedAt: true,
        workflowStatus: true, updatedAt: true, processing: true,
        filePath: true,
        name: true,
        embeddings: true,
      }
    });

    if (!document) {
      return NextResponse.json(
        { error: 'Document not found' },
        { status: 404 }
      );
    }

    // Verify user has access to the document's organization
    if (!canAccessDocument(user, { ...document, deletedAt: null }, 'DELETE')) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }

    const permanent = request.nextUrl.searchParams.get('permanent') === 'true';

    if (!permanent) {
      if (archiveBusy(document)) {
        return NextResponse.json({ error: 'Wait for document processing to finish before archiving.' }, { status: 409 });
      }
      const softDeletedDoc = await prisma.document.update({
        where: { id: documentId, updatedAt: document.updatedAt },
        data: { ...archiveFields(document), deletedAt: new Date() }
      });
      defaultVectorSearchCache.clear();

      return NextResponse.json({
        success: true,
        message: 'Document moved to trash successfully',
        id: softDeletedDoc.id
      });
    }

    await prisma.document.update({ where: { id: documentId }, data: { deletedAt: new Date() } });
    defaultVectorSearchCache.clear();
    const docEmbeddings = jsonObject(document.embeddings);
    const hasStoredVectors = Array.isArray(docEmbeddings.chunks) && docEmbeddings.chunks.length > 0;
    const pineconeKey = process.env.PINECONE_API_KEY || '';
    const isPineconeConfigured = Boolean(
      pineconeKey && !/placeholder|your[-_]|changeme|example/i.test(pineconeKey)
    );
    if (hasStoredVectors || isPineconeConfigured || process.env.ENABLE_PGVECTOR_FALLBACK === 'true') {
      try {
        await defaultEmbeddingService.deleteDocumentEmbeddings(documentId, document.organizationId);
      } catch {
        // Keep the tombstone so all retrieval paths reject stale vector content. Retryable cleanup.
        console.error('Document vector cleanup failed');
        return NextResponse.json({ error: 'Document access revoked; cleanup failed. Please retry deletion.' }, { status: 503 });
      }
    }

    let storageDeleted = false;
    try {
      if (document.filePath && document.filePath !== `/documents/${documentId}`) {
        storageDeleted = await removeWorkspaceLocalUpload(document.filePath, document.organizationId);
        const key = workspaceObjectKey(document.filePath, document.organizationId);
        if (!storageDeleted && key) {
          if (!supabaseAdmin) throw new Error('Storage unavailable');
          const { error } = await supabaseAdmin.storage.from('documents').remove([key]);
          if (error) throw new Error('Storage cleanup failed');
          storageDeleted = true;
        }
      }
    } catch {
      console.warn('Document storage cleanup failed');
      return NextResponse.json({ error: 'Document access revoked. Retry file cleanup.' }, { status: 503 });
    }

    // Log document deletion for audit trail (before actual deletion)
    try {
      await crudAuditLogger.logDocumentOperation(
        'DELETE',
        documentId,
        'Vault document',
        'unknown',
        null,
        null, // No current data after deletion
        {
          endpoint: `/api/v1/documents/${documentId}`,
          method: 'DELETE',
          userAgent: request.headers.get('user-agent'),
          ipAddress: getClientIP(request),
          storageDeleted
        }
      );
    } catch {
      console.error('Document deletion audit write failed');
      // Don't fail the deletion
    }

    // Step 2: Delete from Prisma Database
    await prisma.document.delete({
      where: { id: documentId }
    });


    return NextResponse.json({
      success: true,
      message: 'Document deleted successfully',
      details: {
        storageDeleted,
        databaseDeleted: true
      }
    });

  } catch (caughtError) {
    console.error('Document deletion failed');

    // Check if it's a Prisma "record not found" error
    if ((caughtError as { code?: string } | null)?.code === 'P2025') {
      return NextResponse.json(
        { error: 'Document not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        error: 'Failed to delete document'
      },
      { status: 500 }
    );
  }
}
function jsonObject(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function jsonInput(value: Record<string, unknown>): Prisma.InputJsonObject {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonObject;
}
