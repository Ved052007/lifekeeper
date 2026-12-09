import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { prisma } from '@/lib/db'
import { supabaseAdmin } from '@/lib/supabase'
import { downloadFileWithFallback } from '@/lib/storage/path-utils'
import { canAccessDocument } from '@/lib/security/access-policy'

/**
 * @swagger
 * /api/v1/documents/{id}/download:
 *   get:
 *     summary: Download a document file
 *     description: Downloads the actual file content for a document. Returns demo content if Supabase is not configured.
 *     tags: [Documents]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Document ID to download
 *     responses:
 *       200:
 *         description: File content successfully downloaded
 *         content:
 *           application/octet-stream:
 *             schema:
 *               type: string
 *               format: binary
 *           image/*:
 *             schema:
 *               type: string
 *               format: binary
 *           text/plain:
 *             schema:
 *               type: string
 *         headers:
 *           Content-Type:
 *             description: MIME type of the file
 *             schema:
 *               type: string
 *           Content-Length:
 *             description: Size of the file in bytes
 *             schema:
 *               type: integer
 *           Content-Disposition:
 *             description: File disposition header
 *             schema:
 *               type: string
 *               example: 'inline; filename="document.pdf"'
 *       401:
 *         description: Unauthorized - user not authenticated
 *       403:
 *         description: Forbidden - user doesn't have access to this document
 *       404:
 *         description: Document not found or file path missing
 *       500:
 *         description: Internal server error or file download failed
 */
function createContentDisposition(filename: string): string {
  const safeAscii = (filename || 'document').replace(/["\r\n\\]/g, '_')
  const utf8Encoded = encodeURIComponent(filename || 'document')
  return `inline; filename="${safeAscii}"; filename*=UTF-8''${utf8Encoded}`
}

const isDev = process.env.NODE_ENV === 'development'

function debugLog(...args: unknown[]) {
  if (isDev) {
    console.log(...args)
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    debugLog('Document download request started')

    const resolvedParams = await params
    const documentId = resolvedParams.id

    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const user = await prisma.user.findUnique({
      where: { clerkId: userId, deletedAt: null },
      select: { id: true, organizationId: true, role: true },
    })

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!documentId) {
      return NextResponse.json(
        { error: 'Document ID required' },
        { status: 400 }
      )
    }

    // Get document and verify access
    let document = null
    try {
      document = await prisma.document.findUnique({
        where: { id: documentId, deletedAt: null },
        select: {
          id: true,
          organizationId: true,
          uploadedById: true,
          deletedAt: true,
          sharing: true,
          filePath: true,
          name: true,
          mimeType: true,
          size: true,
          extractedText: true,
          content: true,
        },
      })
    } catch (dbError) {
      console.error('Database query failed during document download:', dbError)
      return NextResponse.json(
        { error: 'Unable to retrieve document' },
        { status: 500 }
      )
    }

    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 })
    }

    // Verify user has READ access to the document
    if (!canAccessDocument(user, document, 'READ')) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Check if this is a created document (virtual path) vs uploaded document (real file)
    const isCreatedDocument = Boolean(document.filePath?.startsWith('/documents/'))

    if (isCreatedDocument) {
      let content = ''

      if (document.extractedText) {
        content = document.extractedText
      } else if (document.content && typeof document.content === 'object') {
        const contentData = document.content as Record<string, unknown>
        content =
          (typeof contentData?.extractedText === 'string' && contentData.extractedText) ||
          (typeof contentData?.text === 'string' && contentData.text) ||
          (typeof contentData?.summary === 'string' && contentData.summary) ||
          'No content available'
      } else {
        content = 'No content available for this document'
      }

      const textContent = new TextEncoder().encode(content)
      return new Response(textContent, {
        headers: {
          'Content-Type': document.mimeType || 'text/plain; charset=utf-8',
          'Content-Length': textContent.byteLength.toString(),
          'Content-Disposition': createContentDisposition(document.name),
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
          'X-Document-Type': 'created',
        },
      })
    }

    // Check if filePath exists
    if (!document.filePath) {
      if (document.extractedText) {
        const textContent = new TextEncoder().encode(document.extractedText)
        return new Response(textContent, {
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Content-Disposition': createContentDisposition(`${document.name}.txt`),
            'Content-Length': textContent.byteLength.toString(),
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
          },
        })
      }
      return NextResponse.json(
        { error: 'File path not found for document' },
        { status: 404 }
      )
    }

    let fileData = null
    let downloadError = null

    try {
      const result = await downloadFileWithFallback(document.filePath, document.organizationId)
      fileData = result.data
      downloadError = result.error
    } catch (storageError) {
      console.error('Storage download threw exception:', storageError)
      return NextResponse.json(
        { error: 'Storage system error' },
        { status: 500 }
      )
    }

    if (downloadError || !fileData) {
      if (document.extractedText) {
        const textContent = new TextEncoder().encode(document.extractedText)
        return new Response(textContent, {
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Content-Disposition': createContentDisposition(`${document.name}.txt`),
            'Content-Length': textContent.byteLength.toString(),
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
          },
        })
      }

      if (!supabaseAdmin) {
        return NextResponse.json({ error: 'Document storage unavailable' }, { status: 503 })
      }

      console.error('Storage download failed for document:', documentId)
      return NextResponse.json(
        { error: 'Failed to download file' },
        { status: 404 }
      )
    }

    if (fileData.size === 0) {
      return NextResponse.json(
        { error: 'Downloaded file is empty' },
        { status: 422 }
      )
    }

    let arrayBuffer: ArrayBuffer
    try {
      if (typeof (fileData as any).arrayBuffer === 'function') {
        arrayBuffer = await (fileData as any).arrayBuffer()
      } else if (Buffer.isBuffer(fileData)) {
        arrayBuffer = fileData.buffer.slice(fileData.byteOffset, fileData.byteOffset + fileData.byteLength) as ArrayBuffer
      } else if (typeof fileData === 'string') {
        const buf = Buffer.from(fileData, 'utf-8')
        arrayBuffer = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer
      } else {
        const buf = Buffer.from(fileData as any)
        arrayBuffer = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer
      }

      if (!arrayBuffer || arrayBuffer.byteLength === 0) {
        throw new Error('Array buffer is empty or null')
      }
    } catch (bufferError) {
      console.error('Failed to convert file to array buffer:', bufferError)
      return NextResponse.json(
        { error: 'File processing error' },
        { status: 500 }
      )
    }

    return new Response(arrayBuffer, {
      headers: {
        'Content-Type': document.mimeType || 'application/octet-stream',
        'Content-Length': arrayBuffer.byteLength.toString(),
        'Content-Disposition': createContentDisposition(document.name),
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error) {
    console.error('Document download error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
