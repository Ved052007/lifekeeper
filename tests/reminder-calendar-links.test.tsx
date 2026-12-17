/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CreateEditReminderDialog } from '@/components/reminders/create-edit-reminder-dialog';
import type { ReminderItem } from '@/components/reminders/types';
import { RemindersDashboard } from '@/components/reminders/reminders-dashboard';
import type { RecordsSummaryData } from '@/components/records/types';
import { computeNextRecurringDate, type RecurrenceRule } from '@/lib/reminders/types';

jest.mock('@clerk/nextjs', () => ({ useAuth: () => ({ isLoaded: true, userId: 'test' }) }));
jest.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(window.location.search) }));
jest.mock('@/components/reminders/calendar-view', () => ({
  CalendarView: ({ onCreateOnDate }: { onCreateOnDate: (date: string) => void }) =>
    <button onClick={() => onCreateOnDate('2032-02-29')}>Add for this day</button>,
}));
jest.mock('@/components/reminders/reminder-detail-drawer', () => ({
  ReminderDetailDrawer: ({ open, onOpenChange, reminder }: {
    open: boolean; onOpenChange: (open: boolean) => void; reminder?: { title: string };
  }) => open && <button onClick={() => onOpenChange(false)}>{reminder?.title}</button>,
}));

function dashboard(query = '') {
  window.history.replaceState(null, '', '/reminders' + query);
  const request = jest.fn().mockResolvedValue({
    ok: true, json: async () => ({ items: [], item: { title: 'Linked reminder' } }),
  });
  global.fetch = request;
  render(<QueryClientProvider client={new QueryClient()}>
    <RemindersDashboard summary={{} as RecordsSummaryData} onRefreshSummary={jest.fn()} />
  </QueryClientProvider>);
  return request;
}

test.each(['record', 'id'])('opens and clears the %s link without removing other parameters', async key => {
  const request = dashboard('?' + key + '=abc&view=all');
  fireEvent.click(await screen.findByText('Linked reminder'));
  expect(request).toHaveBeenCalledWith('/api/v1/reminders/abc', expect.anything());
  expect(window.location.search).toBe('?view=all');
});

test('calendar creation keeps the chosen day and submits only supported alerts', async () => {
  const request = dashboard();
  fireEvent.click(await screen.findByRole('button', { name: 'Calendar' }));
  fireEvent.click(screen.getByText('Add for this day'));
  expect(screen.getByDisplayValue('2032-02-29')).toBeInTheDocument();
  expect(screen.queryByRole('checkbox', { name: /email|push/i })).not.toBeInTheDocument();
  fireEvent.change(screen.getByPlaceholderText(/Geico/), { target: { value: 'Review policy' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create Reminder' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  const post = request.mock.calls.find(([, opts]) => opts?.method === 'POST');
  expect(JSON.parse(post![1].body)).toMatchObject({
    dueDate: '2032-02-29T00:00:00.000Z', channels: { inApp: true, email: false, push: false },
  });
});

test.each<[RecurrenceRule, string, string]>([
  ['MONTHLY', '2027-01-31', '2027-02-28'],
  ['QUARTERLY', '2027-11-30', '2028-02-29'],
  ['SEMI_ANNUAL', '2028-08-31', '2029-02-28'],
  ['ANNUAL', '2028-02-29', '2029-02-28'],
  ['MONTHLY', '2028-12-15', '2029-01-15'],
])('%s recurrence from %s clamps to the intended month and preserves UTC time', (rule, from, to) => {
  const time = 'T23:45:00.000Z';
  const date = new Date(from + time);
  expect(computeNextRecurringDate(date, rule).toISOString()).toBe(to + time);
  expect(date.toISOString()).toBe(from + time);
});


test('editing clears visible links without replacing hidden links or delivery preferences', async () => {
  const request = jest.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
  global.fetch = request;
  const saved = jest.fn();
  const reminder = {
    id: 'abc', title: 'Renewal', dueDate: '2031-04-21T00:00:00.000Z', description: 'Original note',
    documentId: 'doc1', billId: 'bill1', assetId: 'asset1', channels: { inApp: true, email: true, push: true },
  } as ReminderItem;
  render(<CreateEditReminderDialog open reminder={reminder} initialDueDate="2030-01-01"
    vaultDocuments={[{ id: 'doc1', name: 'Policy', documentType: 'INSURANCE' } as NonNullable<ReminderItem['document']>]}
    onOpenChange={jest.fn()} onSaved={saved} />);
  fireEvent.change(screen.getByDisplayValue('Original note'), { target: { value: '' } });
  fireEvent.change(screen.getByDisplayValue(/Policy/), { target: { value: '' } });
  fireEvent.change(screen.getByDisplayValue('Bill'), { target: { value: 'NONE' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  await waitFor(() => expect(saved).toHaveBeenCalled());
  const payload = JSON.parse(request.mock.calls[0][1].body);
  expect(payload).toMatchObject({ dueDate: reminder.dueDate, description: null, billId: null, documentId: null });
  expect(payload).not.toHaveProperty('assetId');
  expect(payload.channels).toEqual({ inApp: true });
});
