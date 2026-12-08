import { prisma } from '@/lib/prisma';
import { defaultEmbeddingProcessor } from '@/lib/ai/services/document-embedding-processor';
import { processingSnapshot, updateProcessingState } from '@/lib/documents/processing-state';
import { vectorizeDocument } from '@/lib/inngest/functions/vectorize-document';

jest.mock('@/lib/prisma', () => ({ prisma: { document: { findFirst: jest.fn() } } }));
jest.mock('@/lib/ai/services/document-embedding-processor', () => ({ defaultEmbeddingProcessor: { processDocument: jest.fn() } }));
jest.mock('@/lib/inngest/client', () => ({ inngest: { createFunction: (_options: unknown, _trigger: unknown, handler: unknown) => ({ handler }) } }));
jest.mock('@/lib/documents/processing-state', () => ({ ...jest.requireActual('@/lib/documents/processing-state'), updateProcessingState: jest.fn() }));

const document = { id: 'doc-a', organizationId: 'org-a', extractedText: 'Synthetic document.' };
const compute = jest.mocked(defaultEmbeddingProcessor.processDocument);
const sendEvent = jest.fn();
const handler = (vectorizeDocument as unknown as { handler: (context: unknown) => Promise<unknown> }).handler;
const run = () => handler({
  event: { data: { documentId: 'doc-a', organizationId: 'org-a', runId: 'run-a', jobId: 'vector-a' } },
  step: { run: (_name: string, callback: () => unknown) => callback(), sendEvent },
});
let state = processingSnapshot(null);

beforeEach(() => {
  jest.clearAllMocks();
  state = processingSnapshot({ runId: 'run-a', currentStatus: 'QUEUED' });
  (prisma.document.findFirst as jest.Mock).mockResolvedValue(document);
  jest.mocked(updateProcessingState).mockImplementation(async (id, update, org) => {
    expect(org).toBe('org-a');
    state = await update(state);
    return { id, processing: state };
  });
  compute.mockResolvedValue({ success: true, processingTimeMs: 1, stats: { chunksCreated: 1, tokensProcessed: 3, costEstimate: 0 } });
});

test('the current run finishes after embeddings are saved', async () => {
  await run();
  expect(compute).toHaveBeenCalledWith(expect.objectContaining({ processing: expect.objectContaining({ runId: 'run-a' }) }), {});
  expect(state.currentStatus).toBe('COMPLETED');
  expect(sendEvent).toHaveBeenCalledWith('vectorization-completed', expect.objectContaining({ name: 'document/vectorize.completed' }));
});

test('a superseded vector job leaves the current run untouched', async () => {
  state = processingSnapshot({ runId: 'run-b', currentStatus: 'QUEUED' });
  await expect(run()).rejects.toThrow('superseded');
  expect(state).toMatchObject({ runId: 'run-b', currentStatus: 'QUEUED' });
  expect(compute).not.toHaveBeenCalled();
  expect(sendEvent).not.toHaveBeenCalled();
});
