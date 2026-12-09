import { NextResponse } from 'next/server'
import { auth, currentUser } from '@clerk/nextjs/server'
import { db } from '@/lib/db'
import { provisionUser } from '@/lib/auth/provision-user'

export async function POST() {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const existingUser = await db.user.findFirst({
      where: { clerkId: userId, deletedAt: null },
      include: { organization: true },
    })

    if (existingUser) {
      return NextResponse.json({
        success: true,
        data: existingUser,
        message: 'User already exists',
      })
    }

    const clerkUser = await currentUser()
    if (!clerkUser) {
      return NextResponse.json({ success: false, error: 'Clerk user not found' }, { status: 404 })
    }

    const provisioned = await provisionUser({
      id: clerkUser.id,
      firstName: clerkUser.firstName,
      lastName: clerkUser.lastName,
      imageUrl: clerkUser.imageUrl,
      emailAddresses: clerkUser.emailAddresses,
    })

    return NextResponse.json({
      success: true,
      data: provisioned,
      message: 'User synced successfully',
    })
  } catch (error) {
    console.error('Error syncing user:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error',
      },
      { status: 500 }
    )
  }
}