import { NextResponse } from 'next/server'
import { databaseProbe } from '@/lib/monitoring/database-probe'

export const dynamic = 'force-dynamic'

export async function GET() {
  const { healthy, requestId } = await databaseProbe()
  return NextResponse.json(
    { status: healthy ? 'healthy' : 'unhealthy' },
    { status: healthy ? 200 : 503, headers: { 'Cache-Control': 'no-store', 'X-Request-Id': requestId } }
  )
}

export async function HEAD() {
  const { healthy, requestId } = await databaseProbe()
  return new NextResponse(null, {
    status: healthy ? 200 : 503,
    headers: { 'Cache-Control': 'no-store', 'X-Request-Id': requestId },
  })
}
