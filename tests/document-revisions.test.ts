import { prisma } from '@/lib/db';
import { updateDocumentRevisions } from '@/lib/documents/revisions';

jest.mock('@/lib/db', () => ({ prisma: { $transaction: jest.fn() } }));

const document = { findFirst: jest.fn(), update: jest.fn() };
const scope = { id: 'fixture-document', organizationId: 'fixture-tenant', deletedAt: null };

beforeEach(() => {
  jest.clearAllMocks();
  (prisma.$transaction as jest.Mock).mockImplementation(async operation => operation({ document }));
});

test('appends revisions to empty legacy JSON without discarding surrounding metadata', async () => {
  document.findFirst.mockResolvedValue({ revisions: { format: 'legacy' } });

  const result = await updateDocumentRevisions(scope.id, scope.organizationId, 'add', {
    data: { revision: { name: 'Updated fixture' } },
  });

  expect(result).toMatchObject({
    format: 'legacy',
    revisions: [{ id: expect.stringMatching(/^rev_/), version: 1, name: 'Updated fixture' }],
  });
  expect(document.findFirst).toHaveBeenCalledWith({ where: scope, select: { revisions: true } });
  expect(document.update).toHaveBeenCalledWith({
    where: scope,
    data: { revisions: result, updatedAt: expect.any(Date) },
  });
});

test('rejects a missing document without issuing an update', async () => {
  document.findFirst.mockResolvedValue(null);

  await expect(updateDocumentRevisions(scope.id, scope.organizationId, 'add', {
    revision: { name: 'Other tenant fixture' },
  })).rejects.toMatchObject({ status: 404 });
  expect(document.update).not.toHaveBeenCalled();
});
