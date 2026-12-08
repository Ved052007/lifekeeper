import { auth } from '@clerk/nextjs/server';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/v1/documents/[id]/analyze/route';
import { prisma } from '@/lib/db';
import { processingSnapshot, updateProcessingState } from '@/lib/documents/processing-state';
import { inngest } from '@/lib/inngest/client';

jest.mock('@clerk/nextjs/server', () => ({ auth: jest.fn() }));
jest.mock('@/lib/db', () => ({ prisma: { user: { findFirst: jest.fn() }, document: { findFirst: jest.fn() } } }));
jest.mock('@/lib/inngest/client', () => ({ inngest: { send: jest.fn() } }));
jest.mock('@/lib/security/document-route-guard', () => ({ guardDocumentMutation: jest.fn().mockResolvedValue(null) }));
jest.mock('@/lib/billing/usage-guard', () => ({ guardUsage: jest.fn().mockResolvedValue(null) }));
jest.mock('@/lib/documents/processing-state', () => ({ ...jest.requireActual('@/lib/documents/processing-state'), updateProcessingState: jest.fn() }));

const send = jest.mocked(inngest.send);
let state = processingSnapshot(null);
const request = () => POST(new NextRequest('http://localhost/api/v1/documents/doc-a/analyze', { method: 'POST' }), { params: Promise.resolve({ id: 'doc-a' }) });

beforeEach(() => {
  jest.clearAllMocks();
  state = processingSnapshot(null);
  (auth as unknown as jest.Mock).mockResolvedValue({ userId: 'clerk-a' });
  (prisma.user.findFirst as jest.Mock).mockResolvedValue({ id: 'user-a', organizationId: 'org-a' });
  (prisma.document.findFirst as jest.Mock).mockResolvedValue({ extractedText: 'Synthetic invoice contents.' });
  jest.mocked(updateProcessingState).mockImplementation(async (id, update, org) => {
    expect(org).toBe('org-a');
    state = await update(state);
    return { id, processing: state };
  });
});

test('accepts analysis after the queue acknowledges the scoped persisted run', async () => {
  send.mockResolvedValue({ ids: ['event-a'] });
  const response = await request();
  expect(response.status).toBe(202);
  expect(await response.json()).toMatchObject({ analysisJobId: 'event-a', status: 'QUEUED' });
  expect(send).toHaveBeenCalledWith(expect.objectContaining({
    name: 'document/process.analyze', data: expect.objectContaining({ documentId: 'doc-a', organizationId: 'org-a', runId: state.runId }),
  }));
});

test('reports queue failure and marks the pending run failed', async () => {
  send.mockRejectedValue(new Error('Queue unavailable'));
  expect((await request()).status).toBe(503);
  expect(state.currentStatus).toBe('FAILED');
});

test('a delayed dispatch error preserves a replacement run', async () => {
  send.mockImplementationOnce(async () => {
    state = processingSnapshot({ runId: 'replacement', currentStatus: 'QUEUED' });
    throw new Error('Dispatch timed out');
  });
  expect((await request()).status).toBe(503);
  expect(state).toMatchObject({ runId: 'replacement', currentStatus: 'QUEUED' });
});
