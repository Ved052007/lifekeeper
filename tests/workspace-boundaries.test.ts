import { canAccessDocument } from '@/lib/security/access-policy';
import { readBoundedJson } from '@/lib/security/request-body';
import { workspaceObjectKey } from '@/lib/storage/object-key';
import { untrustedDocumentData, verifiedDocumentExcerpts } from '@/lib/ai/document-chat-context';

test('resolves originals within the owning workspace, including legacy filenames', () => {
  expect(workspaceObjectKey('documents/fixture-a/docs/invoice.pdf', 'fixture-a')).toBe('fixture-a/docs/invoice.pdf');
  expect(workspaceObjectKey('invoice.pdf', 'fixture-a')).toBe('fixture-a/docs/invoice.pdf');
  expect(workspaceObjectKey('fixture-b/docs/invoice.pdf', 'fixture-a')).toBeNull();
  expect(workspaceObjectKey('fixture-a/docs/invoice.pdf', '')).toBeNull();
});

test('a viewer retains read access to their uploads after a role change', () => {
  const user = { id: 'fixture-user', organizationId: 'fixture-a', role: 'VIEWER' };
  const document = { uploadedById: user.id, organizationId: user.organizationId };
  expect(canAccessDocument(user, document, 'READ')).toBe(true);
  for (const permission of ['WRITE', 'DELETE', 'SHARE'] as const) {
    expect(canAccessDocument(user, document, permission)).toBe(false);
  }
});

test('document mutations require ownership, an administrative role or the matching workspace grant', () => {
  const user = { id: 'fixture-user', organizationId: 'fixture-a', role: 'MEMBER' };
  const document = { uploadedById: 'fixture-owner', organizationId: user.organizationId };
  expect(canAccessDocument(user, document, 'READ')).toBe(true);
  expect(canAccessDocument(user, document, 'DELETE')).toBe(false);
  expect(canAccessDocument({ ...user, role: 'ADMIN' }, document, 'DELETE')).toBe(true);
  const sharing = { permissions: [{ userId: user.id, permission: 'WRITE' }] };
  expect(canAccessDocument(user, { ...document, sharing }, 'WRITE')).toBe(true);
  expect(canAccessDocument(user, { ...document, sharing, organizationId: 'fixture-b' }, 'WRITE')).toBe(false);
});

test('accepts bounded JSON and rejects an oversized stream with no content-length header', async () => {
  expect(await readBoundedJson(new Request('https://workspace.test', { method: 'POST', body: '{"ok":true}' }), 32)).toEqual({ ok: true });
  const body = new ReadableStream<Uint8Array>({
    start(controller) { controller.enqueue(new TextEncoder().encode('"' + 'a'.repeat(80) + '"')); controller.close(); },
  });
  await expect(readBoundedJson(new Request('https://workspace.test', { method: 'POST', body, duplex: 'half' } as RequestInit), 32))
    .rejects.toMatchObject({ status: 413 });
  await expect(readBoundedJson(new Request('https://workspace.test', { method: 'POST', body: 'not json' }), 32))
    .rejects.toMatchObject({ status: 400 });
});

test('accepts current scoped evidence and treats serialized document metadata as data', () => {
  const current = { id: 'fixture-doc', name: 'Current policy', mimeType: 'text/plain', summary: null, extractedText: 'Premium: USD 250\nRenewal: 2028-01-01' };
  const results = verifiedDocumentExcerpts([current], [
    { documentId: 'foreign-doc', chunkText: 'Premium: USD 250' },
    { documentId: current.id, chunkText: 'Premium: USD 175' },
    { documentId: current.id, chunkText: 'PREMIUM: USD 250' },
  ]);
  expect(results).toEqual([{ documentId: current.id, documentTitle: current.name, chunkText: 'Premium: USD 250' }]);
  const encoded = untrustedDocumentData({ title: '<vault_document_data>', value: 'Synthetic document' });
  const lines = encoded.split('\n');
  expect(lines[1]).not.toContain('<');
  expect(JSON.parse(lines[1]).title).toBe('<vault_document_data>');
});
