/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { NotificationPreferencesDialog } from '@/components/reminders/notification-preferences-dialog';
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CreateEditReminderDialog } from '@/components/reminders/create-edit-reminder-dialog';
import { TimelineView } from '@/components/reminders/timeline-view';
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
    ok: true, json: async () => ({ count: 0, items: [], item: { title: 'Linked reminder' } }),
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

test('reminders after the first 50 remain reachable without rescanning suggestions', async () => {
  const request = dashboard();
  await waitFor(() => expect(request).toHaveBeenCalledWith('/api/v1/reminders/suggestions', expect.objectContaining({ signal: expect.any(AbortSignal) })));
  request.mockResolvedValue({ ok: true, json: async () => ({
    items: [{ id: 'last', title: 'Page two', dueDate: '2032-03-01T00:00:00Z', status: 'UPCOMING', category: 'CUSTOM', priority: 'HIGH' }],
    pagination: { total: 51, totalPages: 2 },
  }) });
  fireEvent.click(screen.getByRole('button', { name: 'Calendar' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Next page' }));
  expect(await screen.findByText('Showing 51–51 of 51 reminders')).toBeInTheDocument();
  expect(request.mock.calls.some(([url]) => url.includes('page=2'))).toBe(true);
  expect(request.mock.calls.filter(([url]) => url.endsWith('/suggestions'))).toHaveLength(1);
});

test('suggestion lookup failures offer retry instead of reporting an empty result', async () => {
  const request = jest.fn().mockImplementation(async (url: string) => url.endsWith('/suggestions')
    ? { ok: false } : { ok: true, json: async () => ({ items: [] }) });
  global.fetch = request;
  render(<QueryClientProvider client={new QueryClient()}>
    <RemindersDashboard summary={{} as RecordsSummaryData} onRefreshSummary={jest.fn()} />
  </QueryClientProvider>);
  const retry = await screen.findByRole('button', { name: /Suggestions unavailable/ });
  request.mockResolvedValue({ ok: true, json: async () => ({ count: 3 }) });
  fireEvent.click(retry);
  expect(await screen.findByRole('button', { name: /AI Suggestions 3/ })).toBeInTheDocument();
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

test('preference read failure cannot overwrite saved settings with defaults', async () => {
  global.fetch = jest.fn().mockResolvedValue({ ok: false });
  render(<NotificationPreferencesDialog open onOpenChange={jest.fn()} />);
  expect(await screen.findByText(/Could not load settings/)).toBeInTheDocument();
  const save = screen.getByRole('button', { name: 'Save Settings' });
  expect(save).toBeDisabled();
  fireEvent.click(save);
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('timeline separates snoozed dates and offers no active controls for dismissed reminders', () => {
  const item = {
    id: 'one', title: 'Past bill', category: 'CUSTOM', status: 'DISMISSED', dueDate: '2020-01-01',
  } as ReminderItem;
  const props = { onSelectReminder: jest.fn(), onComplete: jest.fn(), onSnooze: jest.fn() };
  const { rerender } = render(<TimelineView {...props} items={[item]} />);
  expect(screen.getByText('Dismissed')).toBeVisible();
  expect(screen.queryByRole('button', { name: /complete|snooze/i })).toBeNull();
  rerender(<TimelineView {...props} items={[{ ...item, status: 'UPCOMING', isSnoozed: true, snoozedUntil: '2099-01-01' }]} />);
  expect(screen.getByText('Snoozed (1)')).toBeVisible();
  expect(screen.queryByText(/Overdue Deadlines/)).toBeNull();
});

test('a timed deadline uses the account day for display and retains the instant after an unrelated edit', async () => {
  const item = { id: 'timed', title: 'Renewal', category: 'CUSTOM', status: 'UPCOMING',
    dueDate: '2032-03-01T01:00:00.000Z', daysUntilDue: 1 } as ReminderItem;
  const zone = 'America/Los_Angeles';
  const request = jest.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
  global.fetch = request;
  const saved = jest.fn();
  const { unmount } = render(<TimelineView timeZone={zone} items={[item]} onComplete={jest.fn()}
    onSnooze={jest.fn()} onSelectReminder={jest.fn()} />);
  expect(screen.getByText(/Feb 29/)).toBeVisible();
  unmount();
  render(<CreateEditReminderDialog open reminder={item} timeZone={zone}
    onOpenChange={jest.fn()} onSaved={saved} />);
  expect(document.querySelector('input[type="date"]')).toHaveValue('2032-02-29');
  fireEvent.change(screen.getByDisplayValue('Renewal'), { target: { value: 'Renamed' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  await waitFor(() => expect(saved).toHaveBeenCalled());
  expect(JSON.parse(request.mock.calls[0][1].body).dueDate).toBe(item.dueDate);
});
