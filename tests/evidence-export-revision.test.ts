import { prisma } from '@/lib/db';
import { exportEvidence } from '@/lib/evidence-packs/export';
import { originalDigest } from '@/lib/evidence-packs/original';
import { requirePack } from '@/lib/evidence-packs/service';
import { downloadFileWithFallback } from '@/lib/storage/path-utils';

jest.mock('@/lib/db', () => ({ prisma: {
  document: { count: jest.fn() },
  lifeEvidenceDocument: { findMany: jest.fn() },
} }));
jest.mock('@/lib/documents/processing-state', () => ({
  ...jest.requireActual('@/lib/documents/processing-state'),
  processingTransaction: (client: unknown, run: (db: unknown) => unknown) => run(client),
}));
jest.mock('@/lib/storage/path-utils', () => ({ downloadFileWithFallback: jest.fn() }));
jest.mock('@/lib/evidence-packs/service', () => ({
  active: { deletedAt: null },
  collectionKey: (organizationId: string, collectionId: string) => ({ organizationId, collectionId }),
  requirePack: jest.fn(),
  selectedDocument: { select: {} },
}));

const organizationId = 'workspace-a';
const fixture = Buffer.from('%PDF-1.7 synthetic evidence');
const revision = 4;
const pack = { revision, kind: 'INSURANCE', reviewed: false, collection: { label: 'Synthetic case' } };
const document = { id: 'source-a', filePath: 'workspace-a/docs/source.pdf', size: fixture.length,
  mimeType: 'application/pdf', updatedAt: new Date('2031-01-01') };
const scope = { operation: 'export' as const, revision, collectionId: 'collection-a',
  documentIds: [document.id], originalsReviewed: true, includeNarrative: false };

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(requirePack).mockResolvedValue(pack as never);
  jest.mocked(prisma.document.count).mockResolvedValue(1);
  jest.mocked(prisma.lifeEvidenceDocument.findMany).mockResolvedValue([{
    documentId: document.id, document, purpose: 'POLICY', mode: 'ORIGINAL', sourceHash: originalDigest(fixture), staleReason: null,
  }] as never);
});

test.each(['pack revision', 'source revision'])('rejects an export if the %s changes during storage retrieval', async change => {
  const fetched = Promise.withResolvers<void>();
  const storage = Promise.withResolvers<Awaited<ReturnType<typeof downloadFileWithFallback>>>();
  jest.mocked(downloadFileWithFallback).mockImplementation(() => {
    fetched.resolve();
    return storage.promise;
  });
  const pending = exportEvidence(organizationId, scope);
  const result = expect(pending).rejects.toMatchObject({ status: 409, message: expect.stringMatching(/changed/) });
  await fetched.promise;
  if (change === 'pack revision') jest.mocked(requirePack).mockResolvedValue({ ...pack, revision: revision + 1 } as never);
  else jest.mocked(prisma.document.count).mockResolvedValue(0);
  storage.resolve({ data: new Blob([new Uint8Array(fixture)]), error: null, actualPath: document.filePath });
  await result;
  if (change === 'source revision') expect(prisma.document.count).toHaveBeenCalledWith({
    where: { organizationId, deletedAt: null, OR: [{
      id: document.id, updatedAt: document.updatedAt,
      evidenceSelections: { some: { organizationId, collectionId: scope.collectionId, staleReason: null } },
    }] },
  });
});
