export interface FileProcessingOptions {
  maxTextLength?: number;
  extractMetadata?: boolean;
  timeout?: number;
  preserveFormatting?: boolean;
  recordPages?: boolean;
}

export type RecordedPage = { page: number; start: number; end: number };

export interface OcrResultEntry {
  engine: 'tesseract.js' | 'docling' | 'pdf-parse';
  status: 'completed' | 'empty' | 'failed' | 'needs-vision-ocr';
  language?: string;
  confidence?: number;
  textLength: number;
  error?: string;
}

export interface FileProcessingResult {
  success: boolean;
  text: string;
  metadata?: {
    method?: string;
    pages?: number;
    tables?: any[];
    images?: any[];
    ocrResults?: OcrResultEntry[];
    isScannedPdf?: boolean;
    needsVisionOcr?: boolean;
    ocrStatus?: 'completed' | 'empty' | 'failed' | 'not-needed';
    recordedPages?: RecordedPage[];
    [key: string]: unknown;
  };
  processing?: {
    durationMs: number;
    method: string;
  };
  error?: { message: string; code?: string };
}

const LEGACY_OCR_PLACEHOLDERS = new Set([
  '[Image document - visual inspection required]',
  '[Image attachment]',
]);

export function isLegacyOcrPlaceholder(text?: string | null): boolean {
  if (!text) return false;
  return LEGACY_OCR_PLACEHOLDERS.has(text.trim());
}

export function isLikelyBinaryGarbage(text?: string | null): boolean {
  if (!text) return false;
  const trimmed = text.trim();
  if (!trimmed) return false;

  if (
    trimmed.startsWith('%PDF-') ||
    trimmed.startsWith('PK\x03\x04') ||
    trimmed.includes('obj<</') ||
    trimmed.includes('FlateDecode') ||
    trimmed.includes('endstream')
  ) {
    return true;
  }

  // Check for NUL bytes or excessive non-printable control chars in first 2000 chars
  const sample = trimmed.slice(0, 2000);
  let controlCount = 0;
  for (let i = 0; i < sample.length; i++) {
    const code = sample.charCodeAt(i);
    if (code === 0) return true;
    if ((code < 9 || (code > 13 && code < 32)) && code !== 27) {
      controlCount++;
    }
  }
  return sample.length > 20 && controlCount / sample.length > 0.1;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function extractExcelText(buffer: Buffer): Promise<{ text: string; sheetCount: number; tables: any[] }> {
  const ExcelJSModule: any = await import('exceljs');
  const ExcelJS = ExcelJSModule.default ?? ExcelJSModule;
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const sections: string[] = [];
  const tables: any[] = [];

  workbook.eachSheet((worksheet: any) => {
    const rows: string[][] = [];
    worksheet.eachRow({ includeEmpty: false }, (row: any) => {
      const values = Array.isArray(row.values) ? row.values.slice(1) : [];
      const cells = values.map((cell: any) => {
        if (cell === null || cell === undefined) return '';
        if (typeof cell === 'object') {
          if ('text' in cell && typeof cell.text === 'string') return cell.text.trim();
          if ('result' in cell && cell.result !== undefined) return String(cell.result).trim();
          if ('richText' in cell && Array.isArray(cell.richText)) {
            return cell.richText.map((part: any) => part?.text || '').join('').trim();
          }
          if (cell instanceof Date) return cell.toISOString().split('T')[0];
        }
        return String(cell).trim();
      });

      if (cells.some((c: string) => c.length > 0)) {
        rows.push(cells);
      }
    });

    if (rows.length > 0) {
      const formattedRows = rows.map((r) => r.join('\t')).join('\n');
      sections.push(`Sheet: ${worksheet.name}\n${formattedRows}`);
      tables.push({
        sheetName: worksheet.name,
        rowCount: rows.length,
        headers: rows[0] || [],
      });
    }
  });

  return {
    text: sections.join('\n\n').trim(),
    sheetCount: workbook.worksheets?.length ?? sections.length,
    tables,
  };
}

class ServerFileProcessor {
  async processFileWithFallback(
    input: Buffer | File,
    mimeTypeOrOptions?: string | FileProcessingOptions,
    maybeOptions?: FileProcessingOptions
  ): Promise<FileProcessingResult> {
    const start = Date.now();
    const mimeType =
      typeof mimeTypeOrOptions === 'string'
        ? mimeTypeOrOptions
        : input instanceof File
          ? input.type || 'application/octet-stream'
          : 'text/plain';
    const options =
      typeof mimeTypeOrOptions === 'object' ? mimeTypeOrOptions : (maybeOptions ?? {});
    const maxLen = options.maxTextLength ?? 2_000_000;
    const timeoutMs = options.timeout ?? 45_000;

    try {
      const buffer = Buffer.isBuffer(input)
        ? input
        : Buffer.from(await input.arrayBuffer());

      let text = '';
      let method = 'utf8-fallback';
      const metadata: Record<string, any> = {
        mimeType,
        size: buffer.length,
        tables: [],
        images: [],
        ocrResults: [] as OcrResultEntry[],
        isScannedPdf: false,
        needsVisionOcr: false,
        ocrStatus: 'not-needed',
      };

      if (mimeType === 'application/pdf') {
        let pdfParseError: string | undefined;
        try {
          const { default: pdfParse } = await import('pdf-parse/lib/pdf-parse.js');
          const pages: RecordedPage[] = [];
          let recordedText = '';
          const pageOptions = options.recordPages ? {
            async pagerender(page: {
              pageNumber: number;
              getTextContent(): Promise<{ items: { str: string; transform: number[] }[] }>;
            }) {
              const { items } = await page.getTextContent();
              let lastY: number | undefined;
              const lines: string[] = [];
              for (const item of items) {
                const y = item.transform[5];
                if (lastY === undefined || lastY !== y) lines.push(item.str);
                else lines[lines.length - 1] += item.str;
                lastY = y;
              }
              const separator = recordedText.length ? '\n\n' : '';
              const start = recordedText.length + separator.length;
              const value = lines.join('\n').trim().slice(0, Math.max(0, maxLen - start));
              if (value) {
                recordedText += separator + value.trimEnd();
                pages.push({ page: page.pageNumber, start, end: recordedText.length });
              }
              return '';
            },
          } : undefined;
          // The bundled PDF.js uses typed-array slice semantics while reading streams.
          const parsed = await withTimeout(pdfParse(new Uint8Array(buffer), pageOptions), timeoutMs, 'PDF text extraction');
          text = options.recordPages ? recordedText : (parsed?.text || '').trim();
          if (pages.length) metadata.recordedPages = pages;
          metadata.pages = parsed?.numpages;
          metadata.info = parsed?.info;
          method = 'pdf-parse';
        } catch (pdfErr) {
          pdfParseError = pdfErr instanceof Error ? pdfErr.message : 'PDF parsing failed';
          console.warn('PDF parsing failed');
          text = '';
          method = 'pdf-parse-failed';
        }

        // Sanitize: A PDF text extraction must NEVER return raw binary stream objects
        if (text && isLikelyBinaryGarbage(text)) {
          console.warn('Detected raw binary stream in PDF text output, discarding binary garbage');
          text = '';
          method = 'pdf-binary-rejected';
          delete metadata.recordedPages;
        }

        // Detect scanned / image-only PDFs (very low text yield) and attempt Docling OCR if enabled
        const meaningfulChars = text.replace(/\s+/g, '').length;
        if (meaningfulChars < 20) {
          metadata.isScannedPdf = true;

          if (process.env.DOCLING_ENABLED === 'true') {
            const { DoclingProcessor } = await import('./processors/docling-processor');
            const docling = new DoclingProcessor();
            const doclingRes = await docling.processDocument(buffer, 'document.pdf', 'application/pdf', {
              ocrEnabled: true,
              extractTables: true,
              timeoutMs,
            });
            if (doclingRes.success && doclingRes.content && !isLikelyBinaryGarbage(doclingRes.content)) {
              text = doclingRes.content.trim();
              method = 'docling-ocr';
              delete metadata.recordedPages;
              metadata.ocrStatus = 'completed';
              metadata.tables = doclingRes.tables || [];
              metadata.ocrResults.push({
                engine: 'docling',
                status: 'completed',
                textLength: text.length,
              });
            } else {
              metadata.needsVisionOcr = true;
              metadata.ocrStatus = 'empty';
              metadata.ocrResults.push({
                engine: 'docling',
                status: 'failed',
                textLength: 0,
                error: doclingRes.error || 'Docling OCR returned no text',
              });
            }
          } else {
            metadata.needsVisionOcr = true;
            metadata.ocrStatus = pdfParseError ? 'failed' : 'empty';
            metadata.ocrResults.push({
              engine: 'pdf-parse',
              status: 'needs-vision-ocr',
              textLength: text.length,
              error: pdfParseError || 'PDF contains no extractable text layer (likely scanned); multimodal OCR required',
            });
          }
        }
      } else if (
        mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        mimeType === 'application/msword'
      ) {
        try {
          const mammoth = await import('mammoth');
          const res = await withTimeout(
            mammoth.extractRawText({ buffer }),
            timeoutMs,
            'DOCX text extraction'
          );
          text = (res.value || '').trim();
          method = 'mammoth';
        } catch (docxErr) {
          return {
            success: false,
            text: '',
            metadata: { ...metadata, method: 'mammoth-failed' },
            processing: { durationMs: Date.now() - start, method: 'mammoth-failed' },
            error: {
              message: docxErr instanceof Error ? docxErr.message : 'Failed to extract text from Word document',
              code: 'DOCX_PARSE_FAILED',
            },
          };
        }
      } else if (
        mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
        mimeType === 'application/vnd.ms-excel'
      ) {
        try {
          const excelRes = await withTimeout(
            extractExcelText(buffer),
            timeoutMs,
            'Excel spreadsheet extraction'
          );
          text = excelRes.text;
          metadata.pages = excelRes.sheetCount;
          metadata.tables = excelRes.tables;
          method = 'exceljs';
        } catch (xlsxErr) {
          return {
            success: false,
            text: '',
            metadata: { ...metadata, method: 'exceljs-failed' },
            processing: { durationMs: Date.now() - start, method: 'exceljs-failed' },
            error: {
              message: xlsxErr instanceof Error ? xlsxErr.message : 'Failed to extract text from spreadsheet',
              code: 'XLSX_PARSE_FAILED',
            },
          };
        }
      } else if (
        mimeType.startsWith('text/') ||
        mimeType === 'application/json' ||
        mimeType === 'application/csv' ||
        mimeType === 'application/xml' ||
        mimeType === 'application/x-yaml'
      ) {
        text = buffer.toString('utf8');
        method = 'utf8';
      } else if (mimeType.startsWith('image/')) {
        try {
          const TesseractModule: any = await import('tesseract.js');
          const recognize = TesseractModule.recognize || TesseractModule.default?.recognize;
          if (typeof recognize === 'function') {
            const ocrResult: any = await withTimeout(
              recognize(buffer, 'eng'),
              timeoutMs,
              'Tesseract image OCR'
            );
            const ocrText = ocrResult?.data?.text?.trim() || '';
            const confidence =
              typeof ocrResult?.data?.confidence === 'number'
                ? Math.round(ocrResult.data.confidence) / 100
                : undefined;

            if (ocrText.length > 5 && !isLikelyBinaryGarbage(ocrText)) {
              text = ocrText;
              method = 'tesseract-ocr';
              metadata.ocrStatus = 'completed';
              metadata.ocrResults.push({
                engine: 'tesseract.js',
                language: 'eng',
                status: 'completed',
                confidence,
                textLength: ocrText.length,
              });
            } else {
              // Do NOT emit fake placeholder strings; keep text empty and flag vision OCR
              text = '';
              method = 'tesseract-ocr-empty';
              metadata.needsVisionOcr = true;
              metadata.ocrStatus = 'empty';
              metadata.ocrResults.push({
                engine: 'tesseract.js',
                language: 'eng',
                status: 'empty',
                confidence,
                textLength: ocrText.length,
              });
            }
          } else {
            text = '';
            method = 'tesseract-unavailable';
            metadata.needsVisionOcr = true;
            metadata.ocrStatus = 'failed';
            metadata.ocrResults.push({
              engine: 'tesseract.js',
              language: 'eng',
              status: 'failed',
              textLength: 0,
              error: 'Tesseract OCR recognize function unavailable in runtime',
            });
          }
        } catch (ocrErr) {
          const errMessage = ocrErr instanceof Error ? ocrErr.message : 'Image OCR failed';
          console.warn('Image OCR failed');
          text = '';
          method = 'tesseract-ocr-failed';
          metadata.needsVisionOcr = true;
          metadata.ocrStatus = 'failed';
          metadata.ocrResults.push({
            engine: 'tesseract.js',
            language: 'eng',
            status: 'failed',
            textLength: 0,
            error: errMessage,
          });
        }
      } else {
        // Only decode unknown MIME types if the payload is actually readable UTF-8 text (never raw binary)
        const decoded = buffer.toString('utf8');
        if (isLikelyBinaryGarbage(decoded)) {
          return {
            success: false,
            text: '',
            metadata: { ...metadata, method: 'binary-rejected' },
            processing: { durationMs: Date.now() - start, method: 'binary-rejected' },
            error: {
              message: `Unsupported binary format (${mimeType}) for direct text extraction`,
              code: 'UNSUPPORTED_BINARY',
            },
          };
        }
        text = decoded;
        method = 'utf8-fallback';
      }

      if (text.length > maxLen) {
        text = text.slice(0, maxLen);
      }

      metadata.method = method;
      return {
        success: true,
        text,
        metadata,
        processing: { durationMs: Date.now() - start, method },
      };
    } catch (error) {
      return {
        success: false,
        text: '',
        error: {
          message: error instanceof Error ? error.message : 'File processing failed',
        },
      };
    }
  }
}

export const fileProcessor = new ServerFileProcessor();
export default fileProcessor;
