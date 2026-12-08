import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { isPlatformAdmin } from '@/lib/security/platform-admin'

export async function POST() {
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

  return NextResponse.json({
    success: true,
    message: 'Cache cleared - please refresh your browser to clear client-side cache',
  })
}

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

  return NextResponse.json({
    message: 'Debug cache endpoint - use POST to clear cache',
  })
}