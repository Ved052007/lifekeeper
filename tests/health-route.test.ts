jest.mock('@/lib/prisma', () => ({ prisma: { $queryRaw: jest.fn() } }))

import { prisma } from '@/lib/prisma'
import { GET, HEAD } from '@/app/api/v1/health/route'

const query = prisma.$queryRaw as jest.Mock

afterEach(() => query.mockReset())

test('reports a healthy database without exposing diagnostics', async () => {
  query.mockResolvedValue([{ ready: 1 }])

  const response = await GET()

  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ status: 'healthy' })
  expect(response.headers.get('cache-control')).toBe('no-store')
})

test('returns a generic unavailable response when the database is down', async () => {
  query.mockRejectedValue(new Error('private connection details'))

  const response = await GET()

  expect(response.status).toBe(503)
  expect(await response.text()).toBe('{"status":"unhealthy"}')
})

test('preserves a bodyless HEAD probe', async () => {
  query.mockResolvedValue([{ ready: 1 }])

  const response = await HEAD()

  expect(response.status).toBe(200)
  expect(await response.text()).toBe('')
})

test('an empty probe result cannot report a healthy database', async () => {
  query.mockResolvedValue([])
  expect((await GET()).status).toBe(503)
})

test('a stalled probe returns a traceable 503 and a later request can recover', async () => {
  jest.useFakeTimers()
  const log = jest.spyOn(console, 'warn').mockImplementation(() => {})
  try {
    query.mockReturnValueOnce(new Promise(() => {})).mockResolvedValueOnce([{ ready: 1 }])
    const pending = GET()
    await jest.advanceTimersByTimeAsync(3000)
    const response = await pending
    expect(response.status).toBe(503)
    const requestId = response.headers.get('x-request-id')
    expect(requestId).toBeTruthy()
    expect(log).toHaveBeenCalledWith('Database readiness probe failed', { requestId, outcome: 'timeout' })
    const recovered = await HEAD()
    expect(recovered.status).toBe(200)
    expect(recovered.headers.get('x-request-id')).not.toBe(requestId)
    expect(jest.getTimerCount()).toBe(0)
  } finally {
    log.mockRestore()
    jest.useRealTimers()
  }
})
