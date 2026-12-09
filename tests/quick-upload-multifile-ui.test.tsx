/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QuickUploadDialog } from '@/components/dashboard/quick-upload-dialog';

describe('QuickUploadDialog Miscellaneous, Other, and multi-file upload', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('shows Miscellaneous and Other domain choices and uploads multiple selected files cleanly', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'doc-1' }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const onSuccess = jest.fn();
    const onOpenChange = jest.fn();

    render(<QuickUploadDialog open onOpenChange={onOpenChange} onSuccess={onSuccess} />);

    const miscBtn = screen.getByRole('button', { name: /Miscellaneous/i });
    const otherBtn = screen.getByRole('button', { name: /Other/i });
    expect(miscBtn).toBeInTheDocument();
    expect(otherBtn).toBeInTheDocument();

    fireEvent.click(miscBtn);

    const input = screen.getByLabelText(/Select document files/i) as HTMLInputElement;
    expect(input).toHaveAttribute('multiple');

    const fileA = new File(['alpha'], 'receipt-a.pdf', { type: 'application/pdf', lastModified: 1 });
    const fileB = new File(['beta'], 'note-b.txt', { type: 'text/plain', lastModified: 2 });
    fireEvent.change(input, { target: { files: [fileA, fileB] } });

    expect(screen.getByDisplayValue('receipt-a')).toBeInTheDocument();
    expect(screen.getByDisplayValue('note-b')).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: /Deposit 2 Files/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    const bodies = fetchMock.mock.calls.map((call) => call[1]?.body as FormData);
    expect(bodies.map((b) => b.get('documentType'))).toEqual(['OTHER', 'OTHER']);
    expect(bodies.map((b) => b.get('tags'))).toEqual(['["miscellaneous"]', '["miscellaneous"]']);
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  test('retains only failed files when one file in a batch fails so users can retry without duplicating', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'doc-ok' }) })
      .mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({ error: 'Storage busy' }) });
    global.fetch = fetchMock as unknown as typeof fetch;

    const onSuccess = jest.fn();
    render(<QuickUploadDialog open onOpenChange={jest.fn()} onSuccess={onSuccess} />);

    fireEvent.click(screen.getByRole('button', { name: /Other/i }));

    const input = screen.getByLabelText(/Select document files/i);
    const fileA = new File(['ok'], 'good.pdf', { type: 'application/pdf', lastModified: 10 });
    const fileB = new File(['fail'], 'broken.pdf', { type: 'application/pdf', lastModified: 20 });
    fireEvent.change(input, { target: { files: [fileA, fileB] } });

    fireEvent.click(screen.getByRole('button', { name: /Deposit 2 Files/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/1 uploaded, 1 failed/i);
    });

    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Retry Upload/i })).toBeInTheDocument();
  });
});
