import { PDFDocument } from 'pdf-lib';
import { fileProcessor } from '@/lib/file-processing';
import { DoclingProcessor } from '@/lib/file-processing/processors/docling-processor';

afterEach(() => jest.restoreAllMocks());

test.each([true, false])('extracts a text PDF with object streams set to %s', async (useObjectStreams) => {
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText('Synthetic invoice LK-0001');
  const fixture = Buffer.from(await pdf.save({ useObjectStreams }));

  const result = await fileProcessor.processFileWithFallback(fixture, 'application/pdf');
  expect(result).toMatchObject({ success: true, metadata: { method: 'pdf-parse', pages: 1, needsVisionOcr: false } });
  expect(result.text).toContain('Synthetic invoice LK-0001');
});

test('sends a PDF to the Docling page-render endpoint only when enabled', async () => {
  jest.replaceProperty(process, 'env', { ...process.env, DOCLING_ENABLED: 'false' });
  const image = { page: 1, width: 10, height: 10, base64: 'AA==' };
  const fetchPage = jest.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ success: true, images: [image] }));
  const docling = new DoclingProcessor('http://localhost:8001', 'local-test-token');
  const pdf = Buffer.from('fixture');
  expect(await docling.extractPageImages(pdf)).toEqual([]);
  expect(fetchPage).not.toHaveBeenCalled();

  process.env.DOCLING_ENABLED = 'true';
  expect(await docling.extractPageImages(pdf, 2, 100)).toEqual([image]);
  const [url, options] = fetchPage.mock.calls[0];
  expect(url).toBe('http://localhost:8001/extract-page-images');
  expect(options).toMatchObject({ method: 'POST', headers: { Authorization: 'Bearer local-test-token' } });
  expect((options?.body as FormData).get('max_pages')).toBe('2');
  expect((options?.body as FormData).get('dpi')).toBe('100');
});
