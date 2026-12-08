import { Pinecone } from '@pinecone-database/pinecone';
let client: Pinecone | undefined;
export function getPinecone(signal?: AbortSignal): Pinecone {
  const apiKey = process.env.PINECONE_API_KEY;
  if (!apiKey) throw new Error('Pinecone storage is not configured');
  if (signal) return new Pinecone({
    apiKey,
    maxRetries: 0,
    fetchApi: (input, init) => fetch(input, {
      ...init,
      signal: init?.signal ? AbortSignal.any([signal, init.signal]) : signal,
    }),
  });
  return client ??= new Pinecone({ apiKey });
}
