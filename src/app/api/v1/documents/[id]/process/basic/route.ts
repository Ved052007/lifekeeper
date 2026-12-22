import type { Document } from '@prisma/client'
import {
  jsonObject, processingJson, processingSnapshot, processingTransaction,
  processingTransition, ProcessingConflictError, updateProcessingDocument
} from '@/lib/documents/processing-state'
import { activeEvidence } from '@/lib/documents/policy-versions'
import { getCurrentUser } from '@/lib/auth'
import { canAccessDocument } from '@/lib/security/access-policy'
import { readBoundedJson, RequestBodyError } from '@/lib/security/request-body'
import { serializeDocument } from '@/lib/documents/document-response';
import { DocumentType } from '@/types/documents';

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { prisma } from '@/lib/db'
import { z } from 'zod'

/**
 * Basic Processing Request Schema
 */
const BasicProcessingSchema = z.object({
  extractText: z.boolean().default(true)
    .describe("Extract text content from document"),

  parseStructure: z.boolean().default(true)
    .describe("Parse document structure (sections, tables, images)"),

  updateFields: z.object({
    name: z.string().optional()
      .describe("Update document name"),

    tags: z.array(z.string()).optional()
      .describe("Update document tags"),

    setAsideType: z.string().optional()
      .describe("Update set-aside type (8(a), HUBZone, etc.)"),

    naicsCodes: z.array(z.string()).optional()
      .describe("Update NAICS codes"),

    description: z.string().optional()
      .describe("Update document description"),

    documentType: z.enum(Object.values(DocumentType) as [DocumentType, ...DocumentType[]]).optional()
      .describe("Update document type")
  }).optional().describe("Fields to update during processing"),

  options: z.object({
    priority: z.enum(['low', 'normal', 'high']).default('normal')
      .describe("Processing priority"),

    timeout: z.number().min(10).max(300).default(60)
      .describe("Processing timeout in seconds"),

    overwrite: z.boolean().default(false)
      .describe("Overwrite existing extracted content")
  }).optional().describe("Processing options")
})

/**
 * @swagger
 * /api/v1/documents/{id}/process/basic:
 *   post:
 *     summary: Basic document processing
 *     description: |
 *       Performs basic document processing including text extraction, structure parsing,
 *       and field updates. Structure parsing may use an AI provider.
 *
 *       **Includes:**
 *       - Text extraction (extractedText)
 *       - Document structure (sections, tables, images)
 *       - User field updates (tags, setAsideType, naicsCodes)
 *       - Basic metadata updates
 *
 *       Processing time depends on the source file and enabled operations.
 *
 *     tags:
 *       - Document Processing
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Document ID to process
 *         example: "doc_123abc"
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               extractText:
 *                 type: boolean
 *                 default: true
 *                 description: Extract text content from document
 *               parseStructure:
 *                 type: boolean
 *                 default: true
 *                 description: Parse document structure (sections, tables, images)
 *               updateFields:
 *                 type: object
 *                 description: Fields to update during processing
 *                 properties:
 *                   name:
 *                     type: string
 *                     example: "Updated Contract.pdf"
 *                   tags:
 *                     type: array
 *                     items:
 *                       type: string
 *                     example: ["contract", "reviewed"]
 *                   setAsideType:
 *                     type: string
 *                     example: "8(a)"
 *                   naicsCodes:
 *                     type: array
 *                     items:
 *                       type: string
 *                     example: ["541511", "541512"]
 *                   description:
 *                     type: string
 *                     example: "Government contract for IT services"
 *                   documentType:
 *                     type: string
 *                     example: "CONTRACT"
 *               options:
 *                 type: object
 *                 description: Processing options
 *                 properties:
 *                   priority:
 *                     type: string
 *                     enum: [low, normal, high]
 *                     default: normal
 *                   timeout:
 *                     type: number
 *                     minimum: 10
 *                     maximum: 300
 *                     default: 60
 *                     description: Processing timeout in seconds
 *                   overwrite:
 *                     type: boolean
 *                     default: false
 *                     description: Overwrite existing extracted content
 *           example:
 *             extractText: true
 *             parseStructure: true
 *             updateFields:
 *               tags: ["contract", "important"]
 *               setAsideType: "8(a)"
 *               naicsCodes: ["541511"]
 *               description: "Updated government contract"
 *             options:
 *               priority: "normal"
 *               timeout: 60
 *     responses:
 *       200:
 *         description: Basic processing completed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 processing:
 *                   type: object
 *                   properties:
 *                     level:
 *                       type: string
 *                       example: "basic"
 *                     completed:
 *                       type: array
 *                       items:
 *                         type: string
 *                       example: ["text_extraction", "structure_parsing", "field_updates"]
 *                     duration:
 *                       type: string
 *                       example: "2.3s"
 *                     timestamp:
 *                       type: string
 *                       format: date-time
 *                 document:
 *                   type: object
 *                   description: Updated document with basic processing results
 *       400:
 *         description: Bad request - invalid processing options
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied
 *       404:
 *         description: Document not found
 *       409:
 *         description: Document already being processed
 *       500:
 *         description: Internal server error
 */
const failureMessage = 'Basic processing failed'
type Claim = { organizationId: string; runId: string }

function assertActiveRun(document: Document, runId: string) {
  const state = processingSnapshot(document.processing)
  if (state.runId !== runId || state.currentStatus !== 'PROCESSING' ||
      document.workflowStatus === 'ARCHIVED' || document.workflowStatus === 'REJECTED') {
    throw new ProcessingConflictError()
  }
}

function conflict() {
  return NextResponse.json({ error: 'Document processing state changed. Refresh and try again.' }, { status: 409 })
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const startTime = Date.now()
  const { id: documentId } = await params
  let claim: Claim | undefined
  let completed = false

  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!documentId) return NextResponse.json({ error: 'Document ID required' }, { status: 400 })

    const user = await getCurrentUser({ throwOnError: true })
    if (!user?.organizationId) return NextResponse.json({ error: 'Account unavailable' }, { status: 403 })
    const body = request.body ? await readBoundedJson(request, 64 * 1024) : {}
    const validation = BasicProcessingSchema.safeParse(body)
    if (!validation.success) {
      return NextResponse.json({ error: 'Invalid request data', details: validation.error.format() }, { status: 400 })
    }

    const { extractText, parseStructure, updateFields, options } = validation.data
    const { organizationId } = user
    const where = { id: documentId, organizationId, ...activeEvidence }
    const started = await processingTransaction(prisma, async tx => {
      const document = await tx.document.findFirst({
        where,
        select: {
          id: true, organizationId: true, uploadedById: true, sharing: true,
          processing: true, filePath: true, extractedText: true, content: true
        }
      })
      if (!document) return NextResponse.json({ error: 'Document not found' }, { status: 404 })
      if (!canAccessDocument(user, document, 'WRITE')) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
      if (!document.filePath) {
        return NextResponse.json({ error: 'Document has no file attached. Please upload a file first.' }, { status: 400 })
      }
      const current = processingSnapshot(document.processing)
      if (['PROCESSING', 'QUEUED', 'VECTORIZING'].includes(current.currentStatus)) {
        return NextResponse.json({ error: 'Document is already being processed' }, { status: 409 })
      }

      // A retry must never inherit ownership or timing from a terminal run.
      const next = processingTransition({ ...current, runId: null, startedAt: null }, 'PROCESSING', null, {
        progress: 10, currentStep: 'Basic processing'
      })
      if (!next.runId) throw new Error('Missing processing run')
      await tx.document.update({
        where, data: { processing: processingJson(next) }, select: { id: true }
      })
      return { document, runId: next.runId }
    })
    if (started instanceof NextResponse) return started
    const { document, runId } = started
    claim = { organizationId, runId }

    const completedOperations: string[] = []
    let extractedText = document.extractedText
    if (extractText && (!extractedText?.trim() || options?.overwrite)) {
      const { documentProcessor } = await import('@/lib/ai/document-processor')
      const result = await documentProcessor.extractTextOnly(documentId, options?.overwrite)
      if (!result.success || !result.extractedText?.trim()) throw new Error('Text extraction failed')
      extractedText = result.extractedText
      completedOperations.push('text_extraction')
    }

    const existingContent = jsonObject(document.content)
    let structure: Record<string, unknown> | undefined
    if (parseStructure && (!Array.isArray(existingContent.sections) || !existingContent.sections.length || options?.overwrite)) {
      const { documentProcessor } = await import('@/lib/ai/document-processor')
      const result = await documentProcessor.parseStructureOnly(documentId, extractedText ?? undefined)
      if (!result.success || !result.structure) throw new Error('Structure parsing failed')
      structure = result.structure
      completedOperations.push('structure_parsing')
    }

    const { setAsideType, naicsCodes, ...fields } = updateFields ?? {}
    if (Object.keys(updateFields ?? {}).length) completedOperations.push('field_updates')
    const finalUpdatedDocument = await updateProcessingDocument(documentId, organizationId, current => {
      assertActiveRun(current, runId)
      if (current.filePath !== document.filePath || current.extractedText !== document.extractedText ||
          JSON.stringify(current.content) !== JSON.stringify(document.content)) {
        throw new Error('Document content changed during processing')
      }
      const analysis = jsonObject(current.analysis)
      return {
        ...fields,
        ...((setAsideType !== undefined || naicsCodes !== undefined) && {
          analysis: {
            ...analysis,
            metadata: {
              ...jsonObject(analysis.metadata),
              ...(setAsideType !== undefined && { setAsideType }),
              ...(naicsCodes !== undefined && { naicsCodes })
            }
          }
        }),
        ...(structure && { content: { ...existingContent, ...structure } }),
        ...(current.extractedText !== extractedText && { extractedText, embeddings: {} }),
        processing: processingTransition(current.processing, 'COMPLETED', null, { currentStep: null })
      }
    }, runId)

    // A response encoding error cannot undo committed processing.
    claim = undefined
    completed = true
    return NextResponse.json({
      success: true,
      processing: {
        level: 'basic',
        completed: completedOperations,
        duration: `${((Date.now() - startTime) / 1000).toFixed(1)}s`,
        timestamp: new Date().toISOString(),
        operations: {
          textExtraction: completedOperations.includes('text_extraction'),
          structureParsing: completedOperations.includes('structure_parsing'),
          fieldUpdates: completedOperations.includes('field_updates')
        }
      },
      document: serializeDocument(finalUpdatedDocument)
    })
  } catch (error) {
    if (error instanceof RequestBodyError) return NextResponse.json({ error: error.message }, { status: error.status })
    if (error instanceof ProcessingConflictError) return conflict()
    if (completed) {
      console.error('Basic processing response failed after completion')
      return NextResponse.json({ error: 'Processing completed. Refresh to view the document.' }, { status: 500 })
    }
    if (claim) {
      const { organizationId, runId } = claim
      try {
        await updateProcessingDocument(documentId, organizationId, current => {
          assertActiveRun(current, runId)
          return { processing: processingTransition(current.processing, 'FAILED', failureMessage, { currentStep: null }) }
        }, runId)
      } catch (updateError) {
        if (updateError instanceof ProcessingConflictError) return conflict()
        console.error('Basic processing failure could not be recorded')
        return NextResponse.json({ error: 'Unable to confirm processing status. Refresh the document.' }, { status: 503 })
      }
    }
    console.error(failureMessage)
    return NextResponse.json({ error: failureMessage }, { status: 500 })
  }
}
