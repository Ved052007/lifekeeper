import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { db } from '@/lib/db'
import { isPlatformAdmin } from '@/lib/security/platform-admin'

export async function GET() {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  try {
    const { userId } = await auth()

    if (!userId) {
      return NextResponse.json(
        {
          error: 'No userId from auth',
          auth: { userId: null },
        },
        { status: 401 }
      )
    }

    if (!isPlatformAdmin(userId)) {
      return NextResponse.json({ error: 'Platform administrator access required' }, { status: 403 })
    }

    // Get user with organization
    const user = await db.user.findUnique({
      where: { clerkId: userId, deletedAt: null },
      include: { organization: true },
    })

    return NextResponse.json({
      debug: {
        clerkUserId: userId,
        userFound: !!user,
        userData: user
          ? {
              id: user.id,
              clerkId: user.clerkId,
              email: user.email,
              organizationId: user.organizationId,
              organization: user.organization
                ? {
                    id: user.organization.id,
                    name: user.organization.name,
                    slug: user.organization.slug,
                  }
                : null,
            }
          : null,
      },
    })
  } catch (error) {
    console.error('Debug endpoint error:', error)
    return NextResponse.json(
      {
        error: 'Debug endpoint failed',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}
