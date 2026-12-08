/**
 * @swagger
 * /api/v1/upload:
 *   post:
 *     summary: Upload files (images) to storage
 *     description: Upload files to secure cloud storage and return the public URL
 *     tags: [File Upload]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: The file to upload
 *               type:
 *                 type: string
 *                 enum: [profile-image, document, attachment]
 *                 description: Type of file being uploaded
 *                 default: profile-image
 *             required:
 *               - file
 *     responses:
 *       200:
 *         description: File uploaded successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     url:
 *                       type: string
 *                       format: uri
 *                       description: Public URL of the uploaded file
 *                       example: "https://storage.example.com/files/profile-images/abc123.jpg"
 *                     filename:
 *                       type: string
 *                       description: Original filename
 *                       example: "company-logo.jpg"
 *                     size:
 *                       type: number
 *                       description: File size in bytes
 *                       example: 1024000
 *                     contentType:
 *                       type: string
 *                       description: MIME type of the file
 *                       example: "image/jpeg"
 *       400:
 *         description: Bad request - invalid file or parameters
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: "Invalid file type. Only images are allowed."
 *                 code:
 *                   type: string
 *                   example: "INVALID_FILE_TYPE"
 *       401:
 *         description: Unauthorized - missing or invalid authentication
 *       413:
 *         description: File too large
 *       500:
 *         description: Internal server error
 */

import crypto from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { checkRateLimit, rateLimitConfigs } from '@/lib/rate-limit'

// File upload validation schema
const FileUploadSchema = z.object({
  type: z.enum(['profile-image', 'document', 'attachment']).default('profile-image'),
})

// Initialize Supabase client for storage (lazy initialization)
function getSupabaseClient() {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Supabase storage is not configured')
  }

  return createClient(supabaseUrl, supabaseKey)
}

// Strict MIME type and extension allowlists (explicitly excludes HTML, SVG, scripts, executables)
const ALLOWED_IMAGE_TYPES: Record<string, string[]> = {
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
  'image/gif': ['gif'],
}

const ALLOWED_DOCUMENT_TYPES: Record<string, string[]> = {
  ...ALLOWED_IMAGE_TYPES,
  'application/pdf': ['pdf'],
  'text/plain': ['txt'],
  'text/csv': ['csv'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['docx'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['xlsx'],
}

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB
const MAX_IMAGE_SIZE = 5 * 1024 * 1024 // 5MB for images

export async function POST(request: NextRequest) {
  try {
    // Check authentication
    const { userId } = await auth()

    if (!userId) {
      return NextResponse.json(
        {
          success: false,
          error: 'Unauthorized',
          code: 'UNAUTHORIZED',
        },
        { status: 401 }
      )
    }

    const rateLimit = await checkRateLimit(request, rateLimitConfigs.upload, 'v1-upload')
    if (!rateLimit.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Upload rate limit exceeded. Please try again later.',
          code: 'RATE_LIMITED',
        },
        { status: 429, headers: rateLimit.headers }
      )
    }

    // Resolve tenant strictly from database record
    const dbUser = await prisma.user.findUnique({
      where: { clerkId: userId, deletedAt: null },
      select: { id: true, organizationId: true },
    })

    if (!dbUser?.organizationId) {
      return NextResponse.json(
        {
          success: false,
          error: 'User account not found',
          code: 'FORBIDDEN',
        },
        { status: 403 }
      )
    }

    // Parse form data
    const formData = await request.formData()
    const fileEntry = formData.get('file')
    const rawType = formData.get('type')

    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        {
          success: false,
          error: 'No file provided',
          code: 'NO_FILE',
        },
        { status: 400 }
      )
    }
    const file = fileEntry

    const parsedType = FileUploadSchema.safeParse({
      type: typeof rawType === 'string' && rawType.trim() !== '' ? rawType.trim() : undefined,
    })

    if (!parsedType.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid upload type. Allowed types: profile-image, document, attachment',
          code: 'INVALID_UPLOAD_TYPE',
        },
        { status: 400 }
      )
    }
    const type = parsedType.data.type

    if (file.size <= 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Uploaded file is empty',
          code: 'EMPTY_FILE',
        },
        { status: 400 }
      )
    }

    // Validate MIME type, extension, and size
    const allowedMap = type === 'profile-image' ? ALLOWED_IMAGE_TYPES : ALLOWED_DOCUMENT_TYPES
    const maxSize = type === 'profile-image' ? MAX_IMAGE_SIZE : MAX_FILE_SIZE
    const allowedExtensions = allowedMap[file.type]

    if (!allowedExtensions) {
      return NextResponse.json(
        {
          success: false,
          error: `Invalid file type. Allowed types: ${Object.keys(allowedMap).join(', ')}`,
          code: 'INVALID_FILE_TYPE',
        },
        { status: 400 }
      )
    }

    const rawExt = (file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '')
    if (!rawExt || !allowedExtensions.includes(rawExt)) {
      return NextResponse.json(
        {
          success: false,
          error: 'File extension does not match an allowed content type',
          code: 'INVALID_FILE_EXTENSION',
        },
        { status: 400 }
      )
    }

    if (file.size > maxSize) {
      return NextResponse.json(
        {
          success: false,
          error: `File too large. Maximum size: ${maxSize / (1024 * 1024)}MB`,
          code: 'FILE_TOO_LARGE',
        },
        { status: 413 }
      )
    }

    // Generate safe, tenant-scoped unique storage path (no traversal possible)
    const baseName = file.name
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 60)
      .toLowerCase() || 'file'
    const uniqueFilename = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${baseName}.${rawExt}`
    const storagePath = `${dbUser.organizationId}/${type}s/${uniqueFilename}`

    // Convert File to ArrayBuffer for upload
    const fileBuffer = await file.arrayBuffer()

    // Get Supabase client
    const supabase = getSupabaseClient()

    // Upload to Supabase Storage
    const { error: uploadError } = await supabase.storage
      .from('documents')
      .upload(storagePath, fileBuffer, {
        contentType: file.type,
        cacheControl: '3600',
        upsert: false,
      })

    if (uploadError) {
      console.error('Upload error:', uploadError)
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to upload file',
          code: 'UPLOAD_FAILED',
        },
        { status: 500 }
      )
    }

    // Generate short-lived signed URL for private files, or public URL only for profile avatars
    let fileUrl: string | null = null
    if (type === 'profile-image') {
      const { data: urlData } = supabase.storage
        .from('documents')
        .getPublicUrl(storagePath)
      fileUrl = urlData?.publicUrl || null
    } else {
      const { data: signedData } = await supabase.storage
        .from('documents')
        .createSignedUrl(storagePath, 3600)
      fileUrl = signedData?.signedUrl || null
    }

    if (!fileUrl) {
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to generate file URL',
          code: 'URL_GENERATION_FAILED',
        },
        { status: 500 }
      )
    }

    // Return success response
    return NextResponse.json({
      success: true,
      data: {
        url: fileUrl,
        filename: file.name,
        size: file.size,
        contentType: file.type,
        path: storagePath,
      },
    })
  } catch (error) {
    console.error('Upload API error:', error)

    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error',
        code: 'INTERNAL_ERROR',
      },
      { status: 500 }
    )
  }
}

// Handle preflight requests for CORS (same-origin / configured app origin only)
export async function OPTIONS(request: NextRequest) {
  const allowedOrigin = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': allowedOrigin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      Vary: 'Origin',
    },
  })
}