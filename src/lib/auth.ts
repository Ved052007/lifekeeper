import { auth, currentUser } from '@clerk/nextjs/server'
import { prisma } from '@/lib/db'
import { provisionUser } from '@/lib/auth/provision-user'

export async function getCurrentUser({ throwOnError = false } = {}) {
  try {
    const { userId } = await auth()
    if (!userId) return null

    let user = await prisma.user.findFirst({
      where: { clerkId: userId, deletedAt: null },
      include: {
        organization: true,
      },
    })

    // If user is authenticated in Clerk but not yet in DB (e.g. initial sign-in/sign-up without webhook)
    if (!user) {
      const clerkUser = await currentUser()
      if (clerkUser) {
        user = await provisionUser(clerkUser)
      }
    }

    return user
  } catch (error) {
    if (throwOnError) throw error
    console.warn('getCurrentUser fallback:', error)
    return null
  }
}
