/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import fs from 'fs';
import path from 'path';
import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { pdfjs } from 'react-pdf';
import { shouldReloadForChunkError } from '@/components/error-boundary/chunk-error-handler';
import { VaultDocumentDetail } from '@/components/documents/vault-document-detail';
import { PDFViewer } from '@/components/documents/pdf-viewer';
import { FileViewerModal } from '@/components/documents/file-viewer-modal';

let lastDocumentProps: { onLoadError?: (error: Error) => void } | null = null;

jest.mock('react-pdf', () => {
  const workerOptions = { workerSrc: '' };
  return {
    pdfjs: {
      version: '5.3.93',
      GlobalWorkerOptions: workerOptions,
    },
    Document: ({ children, onLoadError }: { children?: React.ReactNode; onLoadError?: (error: Error) => void }) => {
      lastDocumentProps = { onLoadError };
      return <div data-testid="mock-pdf-document">{children}</div>;
    },
    Page: () => <div data-testid="mock-pdf-page" />,
  };
});

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), refresh: jest.fn() }),
}));

jest.mock('@clerk/nextjs', () => ({
  useAuth: () => ({ isLoaded: true, isSignedIn: true, userId: 'user-1', orgId: 'org-1' }),
}));

jest.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: undefined, isFetching: false, isPending: false, error: null }),
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));

const mockUseDocumentFile = jest.fn();
jest.mock('@/hooks/use-document-file', () => ({
  useDocumentFile: (...args: unknown[]) => mockUseDocumentFile(...args),
}));

jest.mock('@/components/documents/vault-document-review', () => ({
  VaultDocumentReview: ({ initialDocument }: { initialDocument?: { name?: string } }) => (
    <div data-testid="mock-vault-review">{initialDocument?.name}</div>
  ),
}));

jest.mock('@/components/documents/vault-edit-modal', () => ({
  VaultEditModal: () => null,
}));

jest.mock('@/components/documents/vault-folder-dialogs', () => ({
  MoveDocumentDialog: () => null,
}));

jest.mock('@/components/life-graph/connection-link', () => ({
  ConnectionLink: () => null,
}));

describe('Document click preview and detail regressions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    lastDocumentProps = null;
    mockUseDocumentFile.mockReturnValue({
      fetchedFile: new File(['%PDF-1.4'], 'sample.pdf', { type: 'application/pdf' }),
      loading: false,
      error: null,
      retryCount: 0,
      status: undefined,
    });
  });

  test('public pdf.worker.min.mjs matches installed react-pdf pdfjs-dist version', () => {
    const workerPath = path.resolve(process.cwd(), 'public/pdf-worker/pdf.worker.min.mjs');
    const pkgPath = path.resolve(
      process.cwd(),
      'node_modules/react-pdf/node_modules/pdfjs-dist/package.json'
    );
    expect(fs.existsSync(workerPath)).toBe(true);
    const workerHead = fs.readFileSync(workerPath, 'utf8').slice(0, 1500);
    const installedPkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { version: string };
    expect(workerHead).toContain(`pdfjsVersion = ${installedPkg.version}`);
  });

  test('PDFViewer uses same-origin worker path and invokes native fallback on load error', () => {
    expect(pdfjs.GlobalWorkerOptions.workerSrc).toBe('/pdf-worker/pdf.worker.min.mjs');
    expect(pdfjs.GlobalWorkerOptions.workerSrc).not.toContain('cdnjs.cloudflare.com');

    const onFallbackToNative = jest.fn();
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <PDFViewer
        file={new File(['%PDF-1.4'], 'sample.pdf', { type: 'application/pdf' })}
        fileName="sample.pdf"
        onDownload={jest.fn()}
        onOpenExternal={jest.fn()}
        onFallbackToNative={onFallbackToNative}
      />
    );

    expect(lastDocumentProps?.onLoadError).toBeDefined();
    act(() => {
      lastDocumentProps?.onLoadError?.(new Error('worker failure'));
    });

    expect(onFallbackToNative).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Failed to load PDF document/i)).toBeInTheDocument();
    consoleSpy.mockRestore();
  });

  test('FileViewerModal falls back to native PDF iframe when PDFViewer fails to load', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <FileViewerModal
        open
        onOpenChange={jest.fn()}
        document={{
          id: 'doc-pdf-1',
          name: '01_gst_tax_invoice.pdf',
          mimeType: 'application/pdf',
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('mock-pdf-document')).toBeInTheDocument();
    });

    act(() => {
      lastDocumentProps?.onLoadError?.(new Error('PDF worker error'));
    });

    await waitFor(() => {
      const iframe = screen.getByTitle('01_gst_tax_invoice.pdf');
      expect(iframe.tagName).toBe('IFRAME');
      expect(iframe).toHaveAttribute('src', '/api/v1/documents/doc-pdf-1/download#toolbar=1');
    });

    consoleSpy.mockRestore();
  });

  test('ChunkErrorHandler ignores third-party CDN worker errors and allows same-origin _next chunk errors', () => {
    const cdnError = new TypeError(
      'Failed to fetch dynamically imported module: http://cdnjs.cloudflare.com/ajax/libs/pdf.js/5.3.93/pdf.worker.min.mjs'
    );
    expect(shouldReloadForChunkError(cdnError, 'http://localhost:3000')).toBe(false);

    const sameOriginNonChunk = new TypeError(
      'Failed to fetch dynamically imported module: http://localhost:3000/pdf-worker/pdf.worker.min.mjs'
    );
    expect(shouldReloadForChunkError(sameOriginNonChunk, 'http://localhost:3000')).toBe(false);

    const nextChunkImportErr = new TypeError(
      'Failed to fetch dynamically imported module: http://localhost:3000/_next/static/chunks/app-page.js'
    );
    expect(shouldReloadForChunkError(nextChunkImportErr, 'http://localhost:3000')).toBe(true);

    const chunkLoadErr = new Error('ChunkLoadError: Loading chunk 123 failed.');
    expect(shouldReloadForChunkError(chunkLoadErr, 'http://localhost:3000')).toBe(true);
  });

  test('proxy matcher skips static .mjs worker scripts', () => {
    const proxySrc = fs.readFileSync(path.resolve(process.cwd(), 'src/proxy.ts'), 'utf8');
    expect(proxySrc).toContain('m?js(?!on)');
  });

  test('VaultDocumentDetail keeps preloaded initialDocument visible without redundant document fetch', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ folders: [] }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const preloadedDoc = {
      id: 'doc-123',
      name: '01_gst_tax_invoice',
      mimeType: 'application/pdf',
      documentType: 'TAXES_FINANCE',
      workflowStatus: 'DRAFT',
      size: 2254,
      tags: [],
      createdAt: '2026-12-09T10:00:00.000Z',
    };

    render(<VaultDocumentDetail documentId="doc-123" initialDocument={preloadedDoc} />);

    expect(screen.getByRole('heading', { name: '01_gst_tax_invoice' })).toBeInTheDocument();
    expect(screen.getByTestId('mock-vault-review')).toHaveTextContent('01_gst_tax_invoice');

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/v1/folders?flat=true');
    });
    expect(fetchMock).not.toHaveBeenCalledWith('/api/v1/documents/doc-123');
  });

  test('VaultDocumentDetail fetches document when initialDocument is absent', async () => {
    const fetchMock = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/folders')) {
        return { ok: true, json: async () => ({ folders: [] }) } as Response;
      }
      return {
        ok: true,
        json: async () => ({
          id: 'doc-456',
          name: '28_credit_card_statement',
          mimeType: 'application/pdf',
          documentType: 'TAXES_FINANCE',
          workflowStatus: 'DRAFT',
          size: 3244,
          tags: [],
          createdAt: '2026-12-09T10:00:00.000Z',
        }),
      } as Response;
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    render(<VaultDocumentDetail documentId="doc-456" initialDocument={null} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: '28_credit_card_statement' })).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/documents/doc-456');
  });
});
