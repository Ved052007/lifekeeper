import { randomUUID } from 'node:crypto'
import { prisma } from '@/lib/prisma'

// Bound the HTTP wait. Prisma owns the underlying connection and query timeouts.
export async function databaseProbe() {
  const requestId = randomUUID()
  let timer: ReturnType<typeof setTimeout> | undefined
  let outcome: 'timeout' | 'unexpected-result' | 'unavailable' | 'ready' = 'unavailable'
  try {
    const rows = await Promise.race([
      prisma.$queryRaw<Array<{ ready: number }>>`SELECT 1 AS ready`,
      new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), 3000) }),
    ])
    outcome = rows === null ? 'timeout' : rows[0]?.ready === 1 ? 'ready' : 'unexpected-result'
  } catch {
    // Connection errors may contain credentials. Log only the classified outcome.
  } finally {
    clearTimeout(timer)
  }
  if (outcome !== 'ready') console.warn('Database readiness probe failed', { requestId, outcome })
  return { healthy: outcome === 'ready', requestId }
}
