import assert from 'node:assert/strict';

const legacyId = 'phase-two-legacy-authored';
const title = 'Synthetic archived-format note';
const richText = '<h2>Legacy renewal checklist</h2><p>Read the <a href="https://example.test/policy">policy terms</a> before renewing.</p>';

export async function readLegacyDocument({ request, database }) {
  await database.prisma.document.create({
    data: {
      id: legacyId, organizationId: 'phase-zero-alpha', uploadedById: 'phase-zero-owner',
      name: title, size: Buffer.byteLength(richText), mimeType: 'text/plain',
      filePath: `/documents/${legacyId}`, uploadDate: new Date('2019-02-01'), lastModified: new Date('2019-02-01'),
      workflowStatus: 'APPROVED', extractedText: null,
      content: { extractedText: richText, sections: [{ id: 'intro', title: 'Checklist', content: richText }] },
      sharing: {}, revisions: {}, embeddings: {}, entities: {}, processing: {}, analysis: {},
    },
  });
  const detail = await request(`/api/v1/documents/${legacyId}`, { actor: 'editor' });
  assert.equal(detail.extractedText, richText);
  assert.equal(detail.content.sections[0].content, richText);
  const download = `/api/v1/documents/${legacyId}/download`;
  const response = await request(download, { actor: 'editor', raw: true });
  assert.equal(response.headers.get('x-document-type'), 'created');
  assert.equal(await response.text(), richText);
  await request(download, { actor: 'foreign', status: 403 });
  console.log('Legacy authored document retained exact stored text and private download');
  return { id: legacyId, text: richText };
}

export async function replayRetiredRoutes(request) {
  const matches = '/api/v1/matches/cached';
  const sam = '/api/v1/admin/sync/sam-gov';
  await request(matches, { actor: null, status: 401 });
  for (const method of ['GET', 'POST']) {
    await request(sam, { actor: null, method, status: 401 });
    await request(sam, { actor: 'editor', method, status: 403 });
  }
  for (const [route, method, actor] of [[matches, 'GET', 'viewer'], [sam, 'GET', 'owner'], [sam, 'POST', 'owner']]) {
    const response = await request(route, { method, actor, status: 410, raw: true });
    assert.match(response.headers.get('cache-control'), /\bno-store\b/);
    const body = await response.json();
    assert.equal(body.code, 'FEATURE_RETIRED');
    assert.equal(body.matches, undefined);
  }
  const showcase = await request('/components-showcase', { actor: null, status: 307, raw: true });
  assert.equal(showcase.headers.get('location'), '/');
  await showcase.body?.cancel();
  console.log('Retired procurement routes kept their authentication and returned explicit 410 responses');
}
