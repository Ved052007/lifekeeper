import { processCapturedDocument } from '@/lib/documents/process-capture';
import { prisma } from '@/lib/db';
import { claimCapture, deferCapture } from '@/lib/documents/capture-jobs';

jest.mock('@/lib/db', () => ({ prisma: {
  document: { findFirst: jest.fn(), update: jest.fn() },
  documentCapture: { findFirst: jest.fn(), findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
} }));
jest.mock('@/lib/inngest/client', () => ({ inngest: {} }));

const run = { id: 'run', organizationId: 'org', targetId: 'doc', attempts: 2 };
beforeEach(() => {
  jest.clearAllMocks();
  (prisma.document.findFirst as jest.Mock).mockResolvedValue({
    processing: { runId: run.id, currentStatus: 'PROCESSING' },
  });
});

test('duplicate delivery respects retry backoff while a fresh delivery can claim its dispatch lease', async () => {
  const dueAt = new Date(Date.now() + 60_000);
  (prisma.documentCapture.findUnique as jest.Mock)
    .mockResolvedValueOnce({ ...run, state: 'QUEUED', dueAt })
    .mockResolvedValueOnce({ ...run, state: 'DELIVERED', dueAt });
  await expect(claimCapture('run', 'org', 'doc')).resolves.toBeNull();
  expect(prisma.documentCapture.update).not.toHaveBeenCalled();
  expect(prisma.document.update).not.toHaveBeenCalled();
  (prisma.documentCapture.update as jest.Mock).mockResolvedValue({ ...run, state: 'RUNNING', leaseToken: 'lease' });
  const claimed = await claimCapture('run', 'org', 'doc');
  expect(claimed?.run.state).toBe('RUNNING');
  (prisma.documentCapture.updateMany as jest.Mock).mockResolvedValueOnce({ count: 0 }).mockResolvedValueOnce({ count: 1 });
  await expect(deferCapture(claimed!.run)).resolves.toBe(false);
  await expect(deferCapture(claimed!.run)).resolves.toBe(true);
  expect(prisma.documentCapture.updateMany).toHaveBeenCalledWith(expect.objectContaining({
    where: { id: 'run', organizationId: 'org', state: 'RUNNING', leaseToken: 'lease' },
  }));
});

jest.mock('@/lib/storage/path-utils', () => ({
  downloadFileWithFallback: async () => ({ data: { arrayBuffer: async () => new ArrayBuffer(10) } }),
}));
jest.mock('@/lib/ai/intelligence/extractor', () => ({
  extractDocumentIntelligence: async () => ({ extractionStatus: 'FAILED' }),
}));
jest.mock('@/lib/ai/intelligence/approval-service', () => ({}));
jest.mock('@/lib/file-processing', () => ({
  fileProcessor: { processFileWithFallback: async () => ({ success: false }) },
}));
jest.mock('@/lib/documents/capture-evidence', () => ({
  captureEvidence: () => ({ textStatus: 'unreadable', pages: [] }),
}));
jest.mock('@/lib/evidence-packs/review', () => ({}));

test.each([
  [null, 1, 'retry-scheduled'],
  ['changed', 1, 'retry-scheduled'],
  [null, 0, 'skipped'],
] as const)('persistence failure with hash %s and %i current leases reports %s', async (sourceHash, count, status) => {
  (prisma.document.findFirst as jest.Mock).mockResolvedValue({
    mimeType: 'text/plain', processing: { runId: run.id, currentStatus: 'PROCESSING' },
  });
  (prisma.documentCapture.findUnique as jest.Mock).mockResolvedValue({ ...run, state: 'DELIVERED' });
  (prisma.documentCapture.update as jest.Mock).mockResolvedValue({ ...run, sourceHash, leaseToken: 'current' });
  (prisma.documentCapture.findFirst as jest.Mock).mockRejectedValue(new Error('transaction interrupted'));
  (prisma.documentCapture.updateMany as jest.Mock).mockResolvedValue({ count });
  await expect(processCapturedDocument('run', 'org', 'doc')).resolves.toEqual({ status });
  expect(prisma.documentCapture.findFirst).toHaveBeenCalledTimes(1);
  expect(prisma.documentCapture.updateMany).toHaveBeenCalledWith(expect.objectContaining({
    where: { id: 'run', organizationId: 'org', state: 'RUNNING', leaseToken: 'current' },
  }));
});
