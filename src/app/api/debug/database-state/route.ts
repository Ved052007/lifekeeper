import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { db } from '@/lib/db'
import { isPlatformAdmin } from '@/lib/security/platform-admin'

export async function GET() {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const { userId } = await auth()
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!isPlatformAdmin(userId)) {
    return NextResponse.json({ error: 'Platform administrator access required' }, { status: 403 })
  }

  try {
    const [userCount, orgCount, profileCount] = await Promise.all([
      db.user.count(),
      db.organization.count(),
      db.profile.count(),
    ])

    return NextResponse.json({
      success: true,
      counts: {
        users: userCount,
        organizations: orgCount,
        profiles: profileCount
      },
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error('Database state debug query failed:', error)
    return NextResponse.json({
      success: false,
      error: 'Database query failed',
    }, { status: 500 })
  }
}