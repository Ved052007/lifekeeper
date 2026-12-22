import { auth } from '@clerk/nextjs/server'
import { NextRequest } from 'next/server'
import { POST } from '@/app/api/v1/documents/[id]/process/basic/route'
import { getCurrentUser } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { documentProcessor } from '@/lib/ai/document-processor'
import { processingSnapshot } from '@/lib/documents/processing-state'
import { serializeDocument } from '@/lib/documents/document-response'

jest.mock('@clerk/nextjs/server', () => ({ auth: jest.fn() }))
jest.mock('@/lib/auth', () => ({ getCurrentUser: jest.fn() }))
jest.mock('@/lib/db', () => ({
  prisma: { $transaction: jest.fn(), document: { findFirst: jest.fn(), update: jest.fn() } }
}))
jest.mock('@/lib/ai/document-processor', () => ({
  documentProcessor: { extractTextOnly: jest.fn(), parseStructureOnly: jest.fn() }
}))
jest.mock('@/lib/documents/document-response', () => ({ serializeDocument: jest.fn() }))

const actor = { id: 'user-a', organizationId: 'org-a', role: 'MEMBER' }
const initial = () => ({
  id: 'doc-a', uploadedById: actor.id, organizationId: actor.organizationId, deletedAt: null,
  filePath: 'synthetic.txt', workflowStatus: 'DRAFT', extractedText: null,
  content: { marker: 'existing' }, analysis: { metadata: { prior: true } },
  processing: processingSnapshot({ currentStatus: 'FAILED', runId: 'old', startedAt: '2000-01-01' })
})
let row = initial()
const request = (body?: string) => POST(
  new NextRequest('http://localhost/api/v1/documents/doc-a/process/basic', { method: 'POST', body }),
  { params: Promise.resolve({ id: row.id }) }
)
const extract = jest.mocked(documentProcessor.extractTextOnly)
const update = prisma.document.update as jest.Mock
const find = prisma.document.findFirst as jest.Mock
const marker = 'private-fixture-detail'

beforeEach(() => {
  jest.resetAllMocks()
  row = initial()
  jest.spyOn(console, 'error').mockImplementation(() => undefined)
  ;(auth as unknown as jest.Mock).mockResolvedValue({ userId: 'clerk-a' })
  ;(getCurrentUser as jest.Mock).mockResolvedValue(actor)
  ;(prisma.$transaction as jest.Mock).mockImplementation(callback => callback(prisma))
  find.mockImplementation(async ({ where }) => {
    if (where.id !== row.id || where.organizationId !== row.organizationId ||
        where.deletedAt !== row.deletedAt || where.workflowStatus?.notIn.includes(row.workflowStatus)) return null
    return { ...row }
  })
  update.mockImplementation(async ({ data }) => {
    row = { ...row, ...data }
    return { ...row }
  })
  extract.mockResolvedValue({ success: true, extractedText: 'Synthetic text' })
  jest.mocked(documentProcessor.parseStructureOnly).mockResolvedValue({
    success: true, structure: { sections: ['Synthetic section'], tables: [], images: [] }
  })
  jest.mocked(serializeDocument).mockImplementation(document => ({ id: document.id }))
})

afterEach(() => {
  try {
    expect(JSON.stringify((console.error as jest.Mock).mock.calls)).not.toContain(marker)
    expect(JSON.stringify(row)).not.toContain(marker)
  } finally {
    jest.restoreAllMocks()
  }
})

test('a committed retry receives a fresh run, passes through text and merges current metadata', async () => {
  extract.mockImplementationOnce(async () => {
    row.analysis.metadata.prior = false
    return { success: true, extractedText: 'New text' }
  })
  const response = await request(JSON.stringify({ updateFields: { setAsideType: 'synthetic' } }))
  expect(response.status).toBe(200)
  const start = update.mock.calls[0][0].data.processing
  expect(start.runId).not.toBe('old')
  expect(start.startedAt).not.toBe('2000-01-01')
  expect(start.progress).toBe(10)
  expect(documentProcessor.parseStructureOnly).toHaveBeenCalledWith(row.id, 'New text')
  expect(row).toMatchObject({
    processing: { currentStatus: 'COMPLETED', runId: start.runId },
    content: { marker: 'existing', sections: ['Synthetic section'] },
    analysis: { metadata: { prior: false, setAsideType: 'synthetic' } }, extractedText: 'New text'
  })
})

test.each(['QUEUED', 'PROCESSING', 'VECTORIZING'])('cannot take over %s', async currentStatus => {
  row.processing = processingSnapshot({ currentStatus, runId: 'busy' })
  expect((await request()).status).toBe(409)
  expect(update).not.toHaveBeenCalled()
})

test('scopes lookups and refuses a viewer, another workspace and archived files before claiming', async () => {
  ;(getCurrentUser as jest.Mock).mockResolvedValueOnce({ ...actor, role: 'VIEWER' })
  expect((await request()).status).toBe(403)
  row.organizationId = 'org-b'
  expect((await request()).status).toBe(404)
  row.organizationId = actor.organizationId
  row.workflowStatus = 'ARCHIVED'
  expect((await request()).status).toBe(404)
  expect(update).not.toHaveBeenCalled()
  expect(extract).not.toHaveBeenCalled()
})

test('rejects invalid and oversized input before starting work', async () => {
  expect((await request('{')).status).toBe(400)
  expect((await request(' '.repeat(65537))).status).toBe(413)
  expect(find).not.toHaveBeenCalled()
  expect(update).not.toHaveBeenCalled()
})

test('a failed claim never attempts a fallback write', async () => {
  update.mockRejectedValueOnce(new Error(marker))
  const response = await request()
  expect(response.status).toBe(500)
  expect(await response.text()).not.toContain(marker)
  expect(update).toHaveBeenCalledTimes(1)
  expect(row.processing.runId).toBe('old')
  expect(extract).not.toHaveBeenCalled()
})

test('records only a safe failure for the claimed workspace and run', async () => {
  extract.mockRejectedValueOnce(new Error(marker))
  const response = await request()
  expect(response.status).toBe(500)
  expect(await response.text()).not.toContain(marker)
  expect(row.processing).toMatchObject({
    currentStatus: 'FAILED', runId: update.mock.calls[0][0].data.processing.runId, error: 'Basic processing failed'
  })
  expect(find.mock.calls[1][0].where).toMatchObject({ id: row.id, organizationId: actor.organizationId, deletedAt: null })
})

test.each(['replaced', 'cancelled', 'completed', 'missing run', 'archived'])(
  'a late error leaves a %s run alone', async change => {
    extract.mockImplementationOnce(async () => {
      if (change === 'replaced') row.processing.runId = 'replacement'
      if (change === 'cancelled') row.processing.currentStatus = 'CANCELLED'
      if (change === 'completed') row.processing.currentStatus = 'COMPLETED'
      if (change === 'missing run') row.processing.runId = null
      if (change === 'archived') row.workflowStatus = 'ARCHIVED'
      throw new Error(marker)
    })
    expect((await request()).status).toBe(409)
    expect(update).toHaveBeenCalledTimes(1)
  }
)

test('an ownership change also blocks late success', async () => {
  extract.mockImplementationOnce(async () => {
    row.processing.runId = null
    return { success: true, extractedText: 'Late result' }
  })
  expect((await request()).status).toBe(409)
  expect(update).toHaveBeenCalledTimes(1)
  expect(row.extractedText).toBeNull()
})

test('a failure after a workspace move cannot write to the new workspace', async () => {
  extract.mockImplementationOnce(async () => {
    row.organizationId = 'org-b'
    throw new Error(marker)
  })
  expect((await request()).status).toBe(503)
  expect(update).toHaveBeenCalledTimes(1)
})

test('a serialization failure leaves the committed result complete', async () => {
  jest.mocked(serializeDocument).mockImplementationOnce(() => { throw new Error(marker) })
  const response = await request()
  expect(response.status).toBe(500)
  expect(await response.text()).toContain('Processing completed')
  expect(row.processing.currentStatus).toBe('COMPLETED')
  expect(update).toHaveBeenCalledTimes(2)
})
