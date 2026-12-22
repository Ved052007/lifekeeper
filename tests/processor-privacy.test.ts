import { inspect } from 'node:util'
import { documentProcessor } from '@/lib/ai/document-processor'
import { documentSectionsAnalyzer } from '@/lib/ai/services/document-sections-analyzer'
import { simpleAIClient } from '@/lib/ai/services/simple-ai-client'
import { processDocumentBasic } from '@/lib/inngest/functions/process-document-basic'
import { prisma } from '@/lib/db'

jest.mock('@/lib/db', () => ({ prisma: {
  document: { findUnique: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
  user: { findFirst: jest.fn() }, notification: { create: jest.fn() },
} }))
jest.mock('@/lib/inngest/client', () => ({ inngest: {
  createFunction: (options: object, _trigger: unknown, handler: unknown) => ({ ...options, handler }),
} }))
jest.mock('@/lib/file-processing', () => ({
  isLikelyBinaryGarbage: () => false, isLegacyOcrPlaceholder: () => false,
}))
jest.mock('@/lib/ai/services/simple-ai-client', () => ({ simpleAIClient: { generateCompletion: jest.fn() } }))

const marker = 'private-synthetic-marker'
const complete = simpleAIClient.generateCompletion as jest.Mock
const find = prisma.document.findUnique as jest.Mock
const update = prisma.document.update as jest.Mock
const read = prisma.document.findFirst as jest.Mock
const notify = prisma.notification.create as jest.Mock
const sendEvent = jest.fn()
const job = { documentId: 'doc', organizationId: 'org', userId: 'user', runId: 'run-a' }
const worker = processDocumentBasic as unknown as {
  handler: (args: unknown) => Promise<unknown>
  onFailure: (args: unknown) => Promise<unknown>
}
const step = { sendEvent, run: (_name: string, fn: () => unknown) => fn() }
const fail = () => worker.onFailure({ event: { data: { event: { data: job } } }, step })
const run = () => worker.handler({ event: { data: job }, step })
const doc = (currentStatus: string, runId: string | null = job.runId) => ({
  name: marker, organizationId: 'org', extractedText: marker, processing: { currentStatus, runId },
})

beforeEach(() => {
  jest.resetAllMocks()
  for (const key of ['log', 'warn', 'error'] as const) jest.spyOn(console, key).mockImplementation(() => {})
})

afterEach(() => {
  try {
    for (const key of ['log', 'warn', 'error'] as const) {
      expect(inspect((console[key] as jest.Mock).mock.calls, { depth: null })).not.toContain(marker)
    }
  } finally {
    jest.restoreAllMocks()
  }
})

test('section analysis keeps names, titles and response excerpts out of logs', async () => {
  const section = { title: marker, content: marker, pageNumber: 2 }
  complete.mockResolvedValue({ content: JSON.stringify([section]) })
  expect(await documentSectionsAnalyzer.analyzeSections(marker, marker)).toEqual({ success: true, sections: [section] })
})

test.each(['invalid JSON', 'provider failure'])('local fallback protects source and error details after %s', async mode => {
  if (mode === 'invalid JSON') complete.mockResolvedValue({ content: '[' + marker + ']' })
  else complete.mockRejectedValue(new Error(marker))
  const result = await documentSectionsAnalyzer.analyzeSections('Source ' + marker, marker)
  expect(result.sections?.[0].content).toBe('Source ' + marker)
  expect(console.warn).toHaveBeenCalled()
})

test('private read failures do not mutate unclaimed runs or escape through processor errors', async () => {
  find.mockRejectedValue(new Error(marker))
  read.mockRejectedValue(new Error(marker))
  expect(await documentProcessor.extractTextOnly(marker)).toEqual({ success: false, error: 'Text extraction failed' })
  expect(await documentProcessor.parseStructureOnly(marker)).toEqual({ success: false, error: 'Structure parsing failed' })
  expect(await documentProcessor.processDocumentBasic(marker, job.organizationId, job.runId)).toEqual({ success: false, error: 'Basic document processing failed' })
  expect(update).not.toHaveBeenCalled()
})

test('a claimed failure records a safe status and notifies only after retry exhaustion', async () => {
  read.mockResolvedValue(doc('PROCESSING'))
  const result = await documentProcessor.processDocumentBasic('doc', 'org', 'run-a', () => { throw new Error(marker) })
  expect(result).toEqual({ success: false, error: 'Basic document processing failed' })
  expect(update).not.toHaveBeenCalled()
  jest.mocked(prisma.user.findFirst).mockResolvedValue(null)
  await fail()
  expect(update.mock.calls[0][0].data.processing).toMatchObject({ currentStatus: 'FAILED', error: 'Basic processing failed' })
  expect(JSON.stringify(update.mock.calls)).not.toContain(marker)
  expect(sendEvent).toHaveBeenCalledTimes(1)
  read.mockResolvedValue(doc('FAILED'))
  await fail()
  expect(update).toHaveBeenCalledTimes(1)
  expect(sendEvent).toHaveBeenCalledTimes(1)
})

test.each([null, doc('PROCESSING', null), doc('PROCESSING', 'new'), doc('CANCELLED'), doc('COMPLETED')])(
  'an inactive run cannot process, fail or notify', async current => {
    read.mockResolvedValue(current)
    expect(await run()).toEqual({ skipped: true })
    await fail()
    expect(update).not.toHaveBeenCalled()
    expect(notify).not.toHaveBeenCalled()
    expect(sendEvent).not.toHaveBeenCalled()
    expect(complete).not.toHaveBeenCalled()
  }
)

test.each(['read', 'commit', 'notice', 'complete'])('recheck workspace and run at %s', async stage => {
  read.mockResolvedValueOnce(doc('QUEUED'))
    .mockResolvedValueOnce(stage === 'read' ? null : doc('PROCESSING'))
    .mockResolvedValueOnce(stage === 'commit' ? doc('PROCESSING', null) : doc('PROCESSING'))
    .mockResolvedValueOnce(stage === 'notice' ? doc('PROCESSING', 'new') : doc('COMPLETED'))
  complete.mockResolvedValue({ content: JSON.stringify([{ title: marker, content: marker }]) })
  ;(prisma.user.findFirst as jest.Mock).mockResolvedValue({ id: 'user' })
  const result = await run()
  expect(result).toMatchObject(stage === 'complete' ? { success: true } : { skipped: true })
  expect(update).toHaveBeenCalledTimes(stage === 'read' || stage === 'commit' ? 1 : 2)
  expect(notify).toHaveBeenCalledTimes(stage === 'complete' ? 1 : 0)
  expect(sendEvent).toHaveBeenCalledTimes(stage === 'complete' ? 1 : 0)
  for (const [{ where }] of read.mock.calls) expect(where).toMatchObject({
    organizationId: 'org', id: 'doc', deletedAt: null, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] },
  })
})
