import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { prisma } from '@/lib/db'
import { serializeDocument } from '@/lib/documents/document-response'
import { getFileTypeFromMimeType, formatFileSize } from '@/components/documents/file-type-utils'
import { crudAuditLogger } from '@/lib/audit/crud-audit-logger'

/**
 * @swagger
 * /api/v1/documents:
 *   get:
 *     summary: Get all documents for the authenticated user's organization
 *     description: Retrieves all documents within the user's organization, optionally filtered by folder
 *     tags: [Documents]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: folderId
 *         schema:
 *           type: string
 *         description: Filter documents by folder ID (null for root folder)
 *       - in: query
 *         name: includeDeleted
 *         schema:
 *           type: boolean
 *           default: false
 *         description: Include soft-deleted documents
 *     responses:
 *       200:
 *         description: Successfully retrieved documents
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 documents:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Document'
 *                 count:
 *                   type: number
 *                   example: 42
 *       401:
 *         description: Unauthorized - user not authenticated
 *       403:
 *         description: Forbidden - user not part of organization
 *       500:
 *         description: Internal server error
 */
export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized', documents: [], count: 0 },
        { status: 401 }
      )
    }

    const user = await prisma.user.findUnique({
      where: { clerkId: userId, deletedAt: null, organization: { deletedAt: null } },
      select: { organizationId: true }
    })

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized', documents: [], count: 0 },
        { status: 401 }
      )
    }

    const searchParams = request.nextUrl.searchParams
    const folderId = searchParams.get('folderId')
    const includeDeleted = searchParams.get('includeDeleted') === 'true'
    const searchQuery = searchParams.get('search')
    const category = searchParams.get('category') || searchParams.get('documentType')
    const tag = searchParams.get('tag')
    const status = searchParams.get('status') || searchParams.get('workflowStatus')
    const sort = searchParams.get('sort') || 'newest'
    const pageParam = searchParams.get('page')
    const limitParam = searchParams.get('limit')

    const page = pageParam ? Math.max(1, parseInt(pageParam, 10) || 1) : 1
    const limit = limitParam ? Math.min(100, Math.max(1, parseInt(limitParam, 10) || 20)) : 50
    const skip = (page - 1) * limit

    // Build query filters
    const whereClause: any = {
      organizationId: user.organizationId
    }

    // Filter by folder if specified
    if (folderId !== null && folderId !== undefined) {
      whereClause.folderId = folderId === 'null' || folderId === '' ? null : folderId
    }

    // Category / documentType filter (supports 'MISCELLANEOUS' via OTHER + tag)
    let requiredTags: string[] = []
    if (category && category !== 'ALL') {
      if (category === 'MISCELLANEOUS') {
        whereClause.documentType = 'OTHER'
        requiredTags.push('miscellaneous')
      } else {
        whereClause.documentType = category
      }
    }

    // Tag filter
    if (tag && tag !== 'ALL') {
      requiredTags.push(tag)
    }

    if (requiredTags.length === 1) {
      whereClause.tags = { has: requiredTags[0] }
    } else if (requiredTags.length > 1) {
      whereClause.tags = { hasEvery: Array.from(new Set(requiredTags)) }
    }

    // Workflow status filter
    if (status && status !== 'ALL') {
      whereClause.workflowStatus = status
    } else if (!includeDeleted) {
      whereClause.workflowStatus = { not: 'ARCHIVED' }
    }

    // Include soft-deleted documents if requested
    if (!includeDeleted) {
      whereClause.deletedAt = null
    }

    // Add search filter if provided
    if (searchQuery && searchQuery.trim().length > 0) {
      const searchTerm = searchQuery.trim()
      // Replace the entire whereClause structure for search
      const baseWhere = { ...whereClause }
      whereClause.AND = [
        baseWhere,
        {
          OR: [
            {
              name: {
                contains: searchTerm,
                mode: 'insensitive'
              }
            },
            {
              mimeType: {
                contains: searchTerm,
                mode: 'insensitive'
              }
            },
            {
              extractedText: {
                contains: searchTerm,
                mode: 'insensitive'
              }
            },
            {
              description: {
                contains: searchTerm,
                mode: 'insensitive'
              }
            }
          ]
        }
      ]
      // Remove conditions that were moved inside baseWhere
      delete whereClause.organizationId
      delete whereClause.folderId
      delete whereClause.documentType
      delete whereClause.tags
      delete whereClause.workflowStatus
      delete whereClause.deletedAt
    }

    // Build orderBy
    let orderBy: any = [{ createdAt: 'desc' }]
    if (sort === 'oldest') {
      orderBy = [{ createdAt: 'asc' }]
    } else if (sort === 'name_asc') {
      orderBy = [{ name: 'asc' }]
    } else if (sort === 'name_desc') {
      orderBy = [{ name: 'desc' }]
    } else if (sort === 'size_desc') {
      orderBy = [{ size: 'desc' }]
    } else if (sort === 'size_asc') {
      orderBy = [{ size: 'asc' }]
    }

    const includeContent = searchParams.get('includeContent') === 'true'

    // Fetch total matching count and paginated documents with lean column projection
    const [totalCount, documents] = await Promise.all([
      prisma.document.count({ where: whereClause }),
      prisma.document.findMany({
        where: whereClause,
        select: {
          id: true,
          name: true,
          documentType: true,
          folderId: true,
          organizationId: true,
          uploadedById: true,
          filePath: true,
          mimeType: true,
          size: true,
          tags: true,
          description: true,
          summary: true,
          isEditable: true,
          securityClassification: true,
          workflowStatus: true,
          uploadDate: true,
          lastModified: true,
          createdAt: true,
          updatedAt: true,
          processing: true,
          ...(includeContent
            ? {
                extractedText: true,
                content: true,
                analysis: true,
                entities: true,
                sharing: true,
                embeddings: true,
                revisions: true,
              }
            : {}),
          uploadedBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          folder: {
            select: {
              id: true,
              name: true,
              color: true,
            },
          },
        },
        orderBy,
        skip,
        take: limit,
      }),
    ])

    const directMappedDocuments = documents.map(serializeDocument)

    return NextResponse.json({
      success: true,
      documents: directMappedDocuments,
      count: directMappedDocuments.length,
      total: totalCount,
      page,
      totalPages: Math.ceil(totalCount / limit),
      limit
    })

  } catch (error) {
    console.error('Error fetching documents:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch documents' },
      { status: 500 }
    )
  }
}

// TRANSFORMATION LAYER COMPLETELY ELIMINATED
// All database values now map DIRECTLY to interface with ZERO transformations
