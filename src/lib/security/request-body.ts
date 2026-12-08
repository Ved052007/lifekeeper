export class RequestBodyError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

async function readBody(request: Request, limit: number): Promise<Uint8Array<ArrayBuffer>> {
  if (Number(request.headers.get('content-length')) > limit) throw new RequestBodyError(413, 'Request body is too large');
  if (!request.body) throw new RequestBodyError(400, 'A request body is required');
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        void reader.cancel().catch(() => undefined);
        throw new RequestBodyError(413, 'Request body is too large');
      }
      chunks.push(value);
    }
  } catch (error) {
    if (error instanceof RequestBodyError) throw error;
    throw new RequestBodyError(400, 'Incomplete request body');
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

export async function readBoundedJson(request: Request, limit: number): Promise<unknown> {
  const bytes = await readBody(request, limit);
  try { return JSON.parse(new TextDecoder().decode(bytes)); }
  catch { throw new RequestBodyError(400, 'Invalid JSON body'); }
}

export async function readBoundedForm(request: Request, limit: number) {
  const contentType = request.headers.get('content-type');
  if (!contentType?.toLowerCase().startsWith('multipart/form-data;')) throw new RequestBodyError(400, 'A multipart upload is required');
  const bytes = await readBody(request, limit);
  try { return await new Response(bytes, { headers: { 'Content-Type': contentType } }).formData(); }
  catch { throw new RequestBodyError(400, 'Invalid multipart upload'); }
}
