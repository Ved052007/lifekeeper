import { prisma } from '@/lib/prisma';
import { textDigest } from '@/lib/ai/vault-evidence';
import { getPinecone } from '@/lib/ai/services/pinecone-client';
import { VectorSearchService } from '@/lib/ai/services/vector-search';

jest.mock('@/lib/prisma', () => ({
  prisma: { document: { findMany: jest.fn() }, documentCapture: { findMany: jest.fn() } },
}));
jest.mock('@/lib/ai/services/pinecone-client', () => ({ getPinecone: jest.fn() }));
jest.mock('@/lib/ai/services/pinecone-namespace-manager', () => ({
  defaultNamespaceManager: { getOrCreateNamespace: jest.fn().mockResolvedValue({ namespace: 'fixture-tenant' }) },
}));

const organizationId = 'fixture-org';
const extractedText = '  Premium USD 450. ';
const quote = extractedText.trim();
const textHash = textDigest(extractedText);
const generation = 'capture-1';
const capture = { id: generation, documentId: 'fixture-doc', textHash, sourceHash: 'fixture', state: 'DONE',
  evidence: { pages: [{ page: 2, start: 0, end: extractedText.length }] } };
const document = {
  id: 'fixture-doc', name: 'Verified title', extractedText, createdAt: new Date(0), tags: [],
  documentType: 'OTHER', content: { capture: { generation } }, processing: { capture: true, runId: generation },
  embeddings: { state: 'complete', sourceRevision: `${generation}:${textHash}`, chunks: [
    { chunkIndex: 0, vectorId: 'active-vector', startChar: 2, endChar: 2 + quote.length, content: quote },
  ] },
};
const match = (id: string, tenant = organizationId) => ({
  id, score: 0.99,
  metadata: { documentId: document.id, organizationId: tenant, chunkIndex: 0,
    documentTitle: 'Untrusted vector title', chunkText: 'Untrusted vector text' },
});
const query = jest.fn();
const findDocuments = prisma.document.findMany as jest.Mock;
const findCaptures = prisma.documentCapture.findMany as jest.Mock;
let originalKey: string | undefined;

beforeEach(() => {
  originalKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = 'synthetic';
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ data: [{ embedding: Array(1536).fill(0.01) }] }));
  (getPinecone as jest.Mock).mockReturnValue({ index: () => ({ namespace: () => ({ query }) }) });
  query.mockReset();
  query.mockResolvedValue({ matches: [match('old-vector'), match('active-vector', 'another-org'), match('active-vector')] });
  findDocuments.mockReset().mockResolvedValue([document]);
  findCaptures.mockReset().mockResolvedValue([capture]);
});
afterEach(() => {
  if (originalKey === undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY = originalKey;
  jest.restoreAllMocks();
});

test('semantic candidates return exact current text from scoped reads', async () => {
  const results = await new VectorSearchService().searchSimilar('synthetic premium', { organizationId });
  expect(results).toHaveLength(1);
  expect(results[0]).toMatchObject({ chunkId: 'active-vector', chunkText: quote, documentTitle: document.name,
    metadata: { page: 2, startChar: 2, digest: expect.stringMatching(/^[a-f0-9]{64}$/) } });
  expect(findDocuments).toHaveBeenCalledTimes(1);
  expect(findDocuments).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({
    organizationId, deletedAt: null, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] },
  }) }));
  expect(findCaptures).toHaveBeenCalledTimes(1);
});

test('partial, reprocessed and no-longer-active sources are excluded even with a warm cache', async () => {
  const search = new VectorSearchService();
  const filters = { organizationId };
  const question = 'synthetic updated premium';
  expect(await search.searchSimilar(question, filters)).toHaveLength(1);
  findDocuments.mockResolvedValueOnce([{ ...document, embeddings: { ...document.embeddings, state: 'partial' } }]);
  expect(await search.searchSimilar(question, filters)).toEqual([]);
  findDocuments.mockResolvedValueOnce([{ ...document, extractedText: 'Different recorded text' }]);
  expect(await search.searchSimilar(question, filters)).toEqual([]);
  findDocuments.mockResolvedValueOnce([]);
  expect(await search.searchSimilar(question, filters)).toEqual([]);
  expect(query).toHaveBeenCalledTimes(1);
});

test('caller cancellation propagates to the query embedding fetch', async () => {
  const controller = new AbortController();
  jest.mocked(fetch).mockImplementationOnce((_, init) => new Promise((_, reject) => {
    controller.abort(new DOMException('Synthetic deadline', 'TimeoutError'));
    expect(init?.signal?.aborted).toBe(true);
    reject(init?.signal?.reason);
  }));
  await expect(new VectorSearchService().searchSimilar('embedding timeout', { organizationId }, {}, controller.signal))
    .rejects.toMatchObject({ name: 'TimeoutError' });
  expect(query).not.toHaveBeenCalled();
});
