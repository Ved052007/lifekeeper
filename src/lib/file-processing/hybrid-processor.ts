import type { FileProcessingOptions, FileProcessingResult } from './index';

class HybridFileProcessor {
  async processFileWithFallback(
    file: File,
    options: FileProcessingOptions = {}
  ): Promise<FileProcessingResult> {
    const maxLen = options.maxTextLength ?? 2_000_000;
    const start = Date.now();

    try {
      // On browser, try text extraction for text-like files immediately or delegate to API
      if (typeof window !== 'undefined') {
        const lowerName = (file.name || '').toLowerCase();
        const isPlainText =
          file.type.startsWith('text/') ||
          file.type === 'application/json' ||
          lowerName.endsWith('.md') ||
          lowerName.endsWith('.txt') ||
          lowerName.endsWith('.csv') ||
          lowerName.endsWith('.json');

        if (isPlainText) {
          const rawText = await file.text();
          return {
            success: true,
            text: rawText.slice(0, maxLen),
            metadata: { method: 'browser-text', size: file.size, mimeType: file.type },
            processing: { durationMs: Date.now() - start, method: 'browser-text' },
          };
        }

        const formData = new FormData();
        formData.append('file', file);

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), options.timeout ?? 60000);
        try {
          const response = await fetch('/api/v1/file-processing', {
            method: 'POST',
            body: formData,
            signal: controller.signal,
          });
          const payload = await response.json().catch(() => null);
          if (response.ok && payload?.success) {
            return {
              success: true,
              text: (payload.text || '').slice(0, maxLen),
              metadata: payload.metadata,
              processing: payload.processing,
            };
          }

          return {
            success: false,
            text: '',
            metadata: payload?.metadata ?? { method: 'server-api-failed', size: file.size, mimeType: file.type },
            error: payload?.error && typeof payload.error === 'object'
              ? payload.error
              : { message: payload?.error || `File processing failed (HTTP ${response.status})` },
          };
        } finally {
          clearTimeout(timeoutId);
        }
      }

      const { fileProcessor } = await import('./index');
      const buffer = Buffer.from(await file.arrayBuffer());
      return fileProcessor.processFileWithFallback(buffer, file.type, options);
    } catch (error) {
      return {
        success: false,
        text: '',
        error: {
          message: error instanceof Error ? error.message : 'Hybrid file processing failed',
        },
      };
    }
  }
}

export const hybridFileProcessor = new HybridFileProcessor();
export default hybridFileProcessor;
