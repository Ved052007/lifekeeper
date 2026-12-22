import { renderToStaticMarkup } from 'react-dom/server';
import Page from '@/app/documents/[id]/page';
import { makeEvidenceSpan, textDigest } from '@/lib/ai/vault-evidence';

const mockFind = jest.fn();
const mockCapture = jest.fn();
const mockUser = jest.fn();
jest.mock('@/lib/db', () => ({ prisma: { document: { findFirst: (...args: unknown[]) => mockFind(...args) } } }));
jest.mock('@/lib/prisma', () => ({ prisma: { documentCapture: { findMany: (...args: unknown[]) => mockCapture(...args) } } }));
jest.mock('@/lib/auth', () => ({ getCurrentUser: () => mockUser() }));
jest.mock('next/navigation', () => ({ useRouter: () => ({}) }));
jest.mock('@/components/layout/lifekeeper-shell', () => ({ LifekeeperShell: ({ children }: React.PropsWithChildren) => children }));
jest.mock('@/components/life-graph/connection-link', () => ({ ConnectionLink: () => null }));
jest.mock('@/components/documents/vault-edit-modal', () => ({ VaultEditModal: () => null }));
jest.mock('@/components/documents/vault-folder-dialogs', () => ({ MoveDocumentDialog: () => null }));
jest.mock('@/components/documents/vault-document-review', () => ({ VaultDocumentReview: () => null }));

const text = 'Preface\n<em>Invoice</em> total USD 27';
const pages = [{ page: 7, start: 8, end: text.length }];
const hash = textDigest(text);
const doc = {
  id: 'invoice', name: 'sample.pdf', mimeType: 'application/pdf', extractedText: text,
  workflowStatus: 'APPROVED', content: { capture: { generation: 'run' } },
};
const capture = { id: 'run', state: 'DONE', documentId: doc.id, textHash: hash, sourceHash: 'source', evidence: { pages } };
const span = makeEvidenceSpan({ id: doc.id, title: doc.name, text, revision: 'run:' + hash, pages }, 8, text.length);
const params = { span: span.digest, start: '8', end: String(text.length) };

async function render(searchParams: Record<string, string | string[]> = params) {
  return renderToStaticMarkup(await Page({ params: Promise.resolve({ id: doc.id }), searchParams: Promise.resolve(searchParams) }));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUser.mockResolvedValue({ organizationId: 'owner' });
  mockFind.mockResolvedValue(doc);
  mockCapture.mockResolvedValue([capture]);
});

test('opens the verified PDF page and renders markup in the quote literally', async () => {
  const html = await render();
  expect(mockFind).toHaveBeenCalledWith(expect.objectContaining({ where: { organizationId: 'owner', deletedAt: null, id: doc.id } }));
  expect(mockCapture).toHaveBeenCalledWith(expect.objectContaining({ where: { organizationId: 'owner', id: { in: ['run'] } } }));
  expect(html).toContain('id="source-passage"');
  expect(html).toContain('&lt;em&gt;Invoice&lt;/em&gt; total USD 27');
  expect(html).toContain('/download#page=7&amp;toolbar=1');
});

test('skips capture access for ordinary links, invalid offsets and unsigned users', async () => {
  expect(await render({})).not.toContain('id="source-passage"');
  for (const start of ['-1', '1.5', '999999', ['0','1']]) {
    expect(await render({ ...params, start })).toContain('could not be verified');
  }
  mockUser.mockResolvedValueOnce(null);
  const before = mockFind.mock.calls.length;
  expect(await render()).not.toContain('Invoice');
  expect(mockFind).toHaveBeenCalledTimes(before);
  expect(mockCapture).not.toHaveBeenCalled();
});

test('rejects altered offsets, digests, stale extractions and archived evidence', async () => {
  for (const query of [{ ...params, start: '7' }, { ...params, span: '0'.repeat(64) }]) {
    expect(await render(query)).toContain('could not be verified');
  }
  mockCapture.mockResolvedValueOnce([{ ...capture, textHash: 'different' }]);
  expect(await render()).toContain('could not be verified');
  mockFind.mockResolvedValueOnce({ ...doc, workflowStatus: 'ARCHIVED' });
  expect(await render()).toContain('could not be verified');
});
