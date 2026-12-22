/**
 * @swagger
 * /api/user:
 *   get:
 *     tags: [Users]
 *     summary: Get current user information
 *     description: |
 *       Retrieve the authenticated user's account information including profile details,
 *       organization membership, and role information.
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: User information retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [success, data]
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/User'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *   
 *   patch:
 *     tags: [Users]
 *     summary: Update user account information
 *     description: |
 *       Update the authenticated user's account information such as name,
 *       timezone preferences, and email notification settings.
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *                 minLength: 1
 *                 description: User's first name
 *                 example: "John"
 *               lastName:
 *                 type: string
 *                 minLength: 1
 *                 description: User's last name
 *                 example: "Doe"
 *               timezone:
 *                 type: string
 *                 description: User's preferred timezone
 *                 example: "America/New_York"
 *               emailOptIn:
 *                 type: boolean
 *                 description: Whether user wants to receive email notifications
 *                 example: true
 *           examples:
 *             name_update:
 *               summary: Update name
 *               value:
 *                 firstName: "John"
 *                 lastName: "Doe"
 *             preferences_update:
 *               summary: Update preferences
 *               value:
 *                 timezone: "America/Los_Angeles"
 *                 emailOptIn: false
 *     responses:
 *       200:
 *         description: User updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [success, data]
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/User'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

import { NextRequest, NextResponse } from 'next/server'
import { auth, currentUser } from '@clerk/nextjs/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { UserUpdateSchema } from '@/lib/validations'
import { asyncHandler, commonErrors } from '@/lib/api-errors'
import { cacheManager } from '@/lib/cache'
import { UsageTrackingService, UsageType } from '@/lib/usage-tracking'
import { readBoundedJson, RequestBodyError } from '@/lib/security/request-body'

const headers = { 'Cache-Control': 'private, no-store' }

async function activeAccount() {
  const { userId } = await auth()
  if (!userId) throw commonErrors.unauthorized()
  const user = await getCurrentUser({ throwOnError: true })
  if (!user || user.clerkId !== userId) throw commonErrors.forbidden()
  return user
}

export const GET = asyncHandler(async () => {
  const user = await activeAccount()
  // Cache only provider attributes. Read membership and preferences on every request.
  const profile = await cacheManager.withCache('clerk-profile:' + user.clerkId, async () => {
    const current = await currentUser()
    if (!current || current.id !== user.clerkId) throw commonErrors.forbidden()
    return { id: current.id, email: current.emailAddresses[0]?.emailAddress,
      firstName: current.firstName, lastName: current.lastName, imageUrl: current.imageUrl,
      createdAt: current.createdAt, lastSignInAt: current.lastSignInAt }
  }, { ttl: 3600, userId: user.clerkId })
  if (!profile.cached) {
    try {
      await UsageTrackingService.trackUsage({
        organizationId: user.organizationId, usageType: UsageType.API_CALL, quantity: 1,
        resourceType: 'user', metadata: { endpoint: '/api/user', cached: false },
      })
    } catch {
      console.warn('User API usage tracking unavailable')
    }
  }
  const { id, name, slug } = user.organization
  return NextResponse.json({ success: true, data: {
    ...profile.data, dbId: user.id, role: user.role, organization: { id, name, slug },
    firstName: user.firstName ?? profile.data.firstName, lastName: user.lastName ?? profile.data.lastName,
    timezone: user.timezone, emailOptIn: user.emailOptIn, lastActiveAt: user.lastActiveAt,
  } }, { headers })
})

export const PATCH = asyncHandler(async (request: NextRequest) => {
  const user = await activeAccount()
  let body: unknown
  try {
    body = await readBoundedJson(request, 64 * 1024)
  } catch (error) {
    if (!(error instanceof RequestBodyError)) throw error
    return NextResponse.json({ success: false, error: error.message }, { status: error.status, headers })
  }
  const changes = UserUpdateSchema.parse(body)
  const data = await db.user.update({
    where: { id: user.id, clerkId: user.clerkId, organizationId: user.organizationId,
      deletedAt: null, organization: { deletedAt: null } },
    data: { ...changes, lastActiveAt: new Date() },
    select: { id: true, clerkId: true, email: true, firstName: true, lastName: true, timezone: true,
      emailOptIn: true, role: true, lastActiveAt: true, updatedAt: true },
  })
  return NextResponse.json({ success: true, data }, { headers })
})
