/** @jest-environment jsdom */
import React from 'react';
import userEvent from '@testing-library/user-event';
import { act, fireEvent, render, screen } from '@testing-library/react';
import OnboardingPage from '@/app/onboarding/page';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));
const originalFetch = global.fetch;
const completion = 'lifekeeper_onboarding_completed';

afterEach(() => {
  global.fetch = originalFetch;
  localStorage.removeItem(completion);
  mockPush.mockReset();
});

test('onboarding reports upload failure, accepts a retry and enters the dashboard only on completion', async () => {
  const user = userEvent.setup();
  const upload = jest.fn()
    .mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({ error: 'Synthetic upload outage' }) })
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ id: 'fixture-1', processingStatus: 'QUEUED' }) });
  global.fetch = upload;
  const { container } = render(<OnboardingPage />);
  const advance = () => fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  advance();
  advance();
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
  const file = new File(['synthetic'], 'fixture.pdf', { type: 'application/pdf' });
  await user.upload(input, file);
  await screen.findByText('Synthetic upload outage');
  expect(screen.queryByText(/securely deposited/i)).toBeNull();
  await user.upload(input, file);
  expect(upload).toHaveBeenCalledTimes(2);
  await screen.findByText(/securely deposited/i);
  expect(screen.queryByText('Synthetic upload outage')).toBeNull();
  expect(upload.mock.calls[1][0]).toBe('/api/v1/documents/upload');
  expect(upload.mock.calls[1][1].body.get('file')).toBe(file);
  advance();
  advance();
  advance();
  expect(mockPush).not.toHaveBeenCalled();
  expect(localStorage.getItem(completion)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Enter Dashboard' }));
  expect(mockPush).toHaveBeenCalledWith('/dashboard');
  expect(localStorage.getItem(completion)).toBe('true');
});

test('a pending upload cannot be skipped or reported as saved without a document ID', async () => {
  const user = userEvent.setup();
  let respond!: (response: Partial<Response>) => void;
  global.fetch = jest.fn(() => new Promise<Response>(resolve => {
    respond = response => resolve(response as Response);
  }));
  const { container } = render(<OnboardingPage />);
  const next = screen.getByRole('button', { name: 'Continue' });
  await user.click(next);
  await user.click(next);
  const input = container.querySelector<HTMLInputElement>('input[type=file]')!;
  await user.upload(input, new File(['example'], 'sample.pdf', { type: 'application/pdf' }));
  expect(input.disabled).toBe(true);
  for (const name of ['Back', 'Continue', 'Skip setup']) {
    expect((screen.getByRole('button', { name }) as HTMLButtonElement).disabled).toBe(true);
  }
  await act(async () => respond({ ok: true, json: async () => ({}) }));
  expect((await screen.findByRole('alert')).textContent).toMatch(/could not be confirmed/);
  expect(screen.queryByText(/securely deposited/i)).toBeNull();
  expect(input.disabled).toBe(false);
  expect(mockPush).not.toHaveBeenCalled();
});
