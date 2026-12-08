import { describe, expect, it } from '@jest/globals';
import { PDFDocument } from 'pdf-lib';
import { fileProcessor } from '../index';

describe('server file processing', () => {
  it.each([
    ['text/plain', 'Receipt paid in full.'],
    ['application/json', '{"amount":20,"currency":"EUR"}'],
    ['text/html', '<h1>Policy terms</h1>'],
    ['text/markdown', '# Warranty terms\n- Retain receipt'],
    ['text/csv', 'item,amount\ncar,20'],
    ['application/xml', '<?xml version="1.0"?><receipt>20</receipt>'],
  ])('extracts %s with its original content and basic metadata', async (mimeType, text) => {
    const input = Buffer.from(text, 'utf8');
    const result = await fileProcessor.processFileWithFallback(input, mimeType);
    expect(result).toMatchObject({
      success: true,
      text,
      metadata: { mimeType, size: input.length, method: 'utf8' },
      processing: { method: 'utf8', durationMs: expect.any(Number) },
    });
  });

  it('honors file MIME and length options when called with a File', async () => {
    const text = 'Résumé\nPolicy terms';
    const file = new File([text], 'fixture.md', { type: 'text/markdown' });
    expect(await fileProcessor.processFileWithFallback(file, { maxTextLength: 6, extractMetadata: false })).toMatchObject({
      success: true, text: 'Résumé', metadata: { mimeType: 'text/markdown', size: Buffer.byteLength(text) },
    });
  });

  it('records no text for empty input', async () => {
    const result = await fileProcessor.processFileWithFallback(Buffer.alloc(0), 'text/plain');
    expect(result.text).toBe('');
    expect(result.metadata?.size).toBe(0);
  });

  it.each([
    ['application/octet-stream', Buffer.from([0, 1, 2, 255])],
    ['unsupported/type', Buffer.from('%PDF-1.4\n')],
    ['application/octet-stream', Buffer.from([0x50, 0x4b, 0x03, 0x04])],
  ])('does not substitute binary data with inferred text for %s', async (mimeType, bytes) => {
    expect(await fileProcessor.processFileWithFallback(bytes, mimeType)).toMatchObject({
      success: false, text: '', error: { code: 'UNSUPPORTED_BINARY' },
    });
  });

  it('extracts actual PDF text within the configured budget', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage().drawText('Synthetic policy receipt for local processing.');
    const bytes = Buffer.from(await pdf.save());
    const result = await fileProcessor.processFileWithFallback(bytes, 'application/pdf', { maxTextLength: 24, timeout: 5000 });
    expect(result).toMatchObject({
      success: true, text: 'Synthetic policy receipt', metadata: { method: 'pdf-parse', pages: 1 },
    });
  });
});
