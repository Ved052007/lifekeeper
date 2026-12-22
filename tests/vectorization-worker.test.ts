import { NonRetriableError } from 'inngest';
import { prisma } from '@/lib/prisma';
import { defaultEmbeddingProcessor } from '@/lib/ai/services/document-embedding-processor';
import { processingSnapshot, updateProcessingState } from '@/lib/documents/processing-state';
import { vectorizeDocument } from '@/lib/inngest/functions/vectorize-document';

jest.mock('@/lib/prisma', () => ({ prisma: { document: { findFirst: jest.fn() } } }));
jest.mock('@/lib/ai/services/document-embedding-processor', () => ({ defaultEmbeddingProcessor: { processDocument: jest.fn() } }));
jest.mock('@/lib/inngest/client', () => ({ inngest: { createFunction: (options: object, _trigger: unknown, handler: unknown) => ({ ...options, handler }) } }));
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

test('cancelled and superseded jobs do not consume the transient retry budget', async () => {
  for (const current of [{ runId: 'run-a', currentStatus: 'CANCELLED' }, { runId: 'run-b', currentStatus: 'QUEUED' }]) {
    state = processingSnapshot(current);
    await expect(run()).rejects.toBeInstanceOf(NonRetriableError);
    expect(state).toMatchObject(current);
  }
  expect(compute).not.toHaveBeenCalled();
  expect(sendEvent).not.toHaveBeenCalled();
});

const fail = () => (vectorizeDocument as unknown as { onFailure: typeof handler }).onFailure({
  event: { data: { event: { data: { documentId: 'doc-a', organizationId: 'org-a', runId: 'run-a' } } } },
  step: { run: (_name: string, callback: () => unknown) => callback(), sendEvent },
});

test('completed vector runs resist duplicate requests and late failures', async () => {
  await run();
  const completed = state;
  await expect(run()).resolves.toMatchObject({ skipped: true });
  await fail();
  expect(state).toBe(completed);
  expect(compute).toHaveBeenCalledTimes(1);
  expect(sendEvent).toHaveBeenCalledTimes(1);
});

test('only the first active failure emits an event and failed runs stay terminal', async () => {
  await fail();
  await fail();
  await expect(run()).resolves.toMatchObject({ skipped: true });
  expect(state.currentStatus).toBe('FAILED');
  expect(compute).not.toHaveBeenCalled();
  expect(sendEvent).toHaveBeenCalledTimes(1);
  expect(sendEvent).toHaveBeenCalledWith('vectorization-failed', expect.objectContaining({ name: 'document/vectorize.failed' }));
});

test('a failure callback cannot report a newer or cancelled run as failed', async () => {
  state = processingSnapshot({ runId: 'run-b', currentStatus: 'QUEUED' });
  await fail();
  expect(state.currentStatus).toBe('QUEUED');
  state = processingSnapshot({ runId: 'run-a', currentStatus: 'CANCELLED' });
  await fail();
  expect(state.currentStatus).toBe('CANCELLED');
  expect(sendEvent).not.toHaveBeenCalled();
});
