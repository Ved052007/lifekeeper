import { auth, currentUser } from '@clerk/nextjs/server'
import { prisma } from '@/lib/db'
import { provisionUser } from '@/lib/auth/provision-user'

export async function getCurrentUser({ throwOnError = false } = {}) {
  try {
    const { userId } = await auth()
    if (!userId) return null

    let user = await prisma.user.findFirst({
      where: { clerkId: userId },
      include: {
        organization: true,
      },
    })

    // If user is authenticated in Clerk but not yet in DB (e.g. initial sign-in/sign-up without webhook)
    if (!user) {
      const clerkUser = await currentUser()
      if (clerkUser?.id === userId) {
        user = await provisionUser(clerkUser)
      }
    }

    // A missing row may race provisioning. A tombstone must never trigger
    // provisioning or authorize the session, even after a unique-key retry.
    if (!user || user.clerkId !== userId || user.deletedAt || user.organization?.deletedAt) return null
    return user
  } catch (error) {
    if (throwOnError) throw error
    console.warn('Account lookup unavailable')
    return null
  }
}
