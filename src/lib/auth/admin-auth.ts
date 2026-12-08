import { auth } from '@clerk/nextjs/server'
import { prisma } from '@/lib/db'
import { isPlatformAdmin } from '@/lib/security/platform-admin'

export async function isAdmin(): Promise<boolean> {
  try {
    const { userId } = await auth()
    if (!userId) return false
    return isPlatformAdmin(userId)
  } catch {
    return false
  }
}

export async function verifyAdminAccess(organizationId?: string) {
  const { userId } = await auth()
  if (!userId) {
    return {
      authorized: false,
      error: 'Unauthorized',
      status: 401 as const,
      statusCode: 401 as const,
    }
  }

  if (isPlatformAdmin(userId)) {
    return { authorized: true, userId, status: 200 as const, statusCode: 200 as const }
  }

  if (organizationId) {
    const user = await prisma.user.findUnique({
      where: { clerkId: userId, deletedAt: null },
      select: { organizationId: true, role: true },
    })

    if (
      user &&
      user.organizationId === organizationId &&
      (user.role === 'OWNER' || user.role === 'ADMIN')
    ) {
      return { authorized: true, userId, status: 200 as const, statusCode: 200 as const }
    }
  }

  return {
    authorized: false,
    error: 'Forbidden - Admin access required',
    status: 403 as const,
    statusCode: 403 as const,
  }
}
