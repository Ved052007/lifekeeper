import { NextRequest } from 'next/server';
import { PATCH as editDate } from '@/app/api/v1/records/important-dates/[id]/route';
import { updateImportantDate } from '@/lib/records/service';
import { GET as cron } from '@/app/api/v1/cron/process-reminders/route';
import { POST as snooze } from '@/app/api/v1/reminders/[id]/snooze/route';
import { PATCH } from '@/app/api/v1/reminders/[id]/route';
import { updateReminder, snoozeReminder } from '@/lib/reminders/service';
import { POST } from '@/app/api/v1/reminders/process-due/route';
import { POST as create } from '@/app/api/v1/reminders/route';
import { processDueReminders } from '@/lib/reminders/scheduler';
import { createReminder, getUserNotificationPreferences } from '@/lib/reminders/service';

jest.mock('@/lib/records/api-auth', () => ({
  requireRecordUser: async () => ({ user: { organizationId: 'org-test', id: 'actor', timezone: 'Asia/Kolkata' } }),
}));
jest.mock('@/lib/reminders/scheduler', () => ({ processDueReminders: jest.fn() }));
jest.mock('@/lib/reminders/service', () => ({
  createReminder: jest.fn(), getUserNotificationPreferences: jest.fn(), updateReminder: jest.fn(), snoozeReminder: jest.fn(),
}));
jest.mock('@/lib/records/service', () => ({ InvalidRecordLinkError: class extends Error {}, updateImportantDate: jest.fn() }));

const request = (body: string) => new NextRequest('https://example.test/api/v1/reminders', { method: 'POST', body });

test('malformed requests cannot trigger notification delivery', async () => {
  for (const body of ['{', '{"dryRun":"false"}', '{"dryrun":true}']) {
    expect((await POST(request(body))).status).toBe(400);
  }
  expect(processDueReminders).not.toHaveBeenCalled();
});

test('partial failures return a non-success HTTP status and preserve workspace scope', async () => {
  (processDueReminders as jest.Mock).mockResolvedValueOnce({ success: false, notificationsCreated: 3 });
  const result = await POST(request('{"dryRun":true}'));
  expect(processDueReminders).toHaveBeenCalledWith({ organizationId: 'org-test', dryRun: true });
  expect(result.status).toBe(503);
  expect(await result.json()).toMatchObject({ success: false, notificationsCreated: 3 });
});

test('cron rejects errors that would broaden dispatch scope or disable dry-run', async () => {
  jest.mocked(processDueReminders).mockClear();
  const env = process.env;
  try {
    process.env = { ...env, CRON_SECRET: 'synthetic' };
    for (const query of ['dryrun=true', 'dryRun=true&dryRun=false', 'organizationId=', 'organizationId=x&organizationId=y']) {
      const response = await cron(new NextRequest('https://example.test/api/v1/cron/process-reminders?' + query,
        { headers: { authorization: 'Bearer synthetic' } }));
      expect(response.status).toBe(400);
    }
    expect(processDueReminders).not.toHaveBeenCalled();
  } finally {
    process.env = env;
  }
});

test('invalid edits and snoozes cannot forge delivery state or mutate a schedule', async () => {
  const params = Promise.resolve({ id: 'fixture' });
  for (const body of ['{', '{"dueDate":null}', '{"dueDate":"2027-02-29"}', '{"metadata":{"deliveryHistory":[]}}']) {
    expect((await PATCH(request(body), { params })).status).toBe(400);
  }
  for (const body of ['{', '{}', '{"snoozeUntil":"2020-01-01"}', '{"durationHours":1,"days":1}']) {
    expect((await snooze(request(body), { params })).status).toBe(400);
  }
  expect(snoozeReminder).not.toHaveBeenCalled();
  expect(updateReminder).not.toHaveBeenCalled();
});

test('a raced edit returns a conflict and storage errors remain private', async () => {
  const params = Promise.resolve({ id: 'fixture' });
  jest.mocked(updateReminder).mockRejectedValueOnce({ code: 'P2025' }).mockRejectedValueOnce(new Error('private detail'));
  const edit = () => PATCH(request('{"title":"new"}'), { params });
  expect((await edit()).status).toBe(409);
  const response = await edit();
  expect(response.status).toBe(500);
  expect(await response.text()).not.toContain('private detail');
});

test('manual creation honors a saved zero-day notice window and an explicit override', async () => {
  (getUserNotificationPreferences as jest.Mock).mockResolvedValueOnce({ defaultLeadDays: 0 });
  for (const reminderLeadDays of [undefined, 5]) {
    const result = await create(request(JSON.stringify({ title: 'Due', dueDate: '2099-05-18', reminderLeadDays })));
    expect(result.status).toBe(201);
    expect(createReminder).toHaveBeenLastCalledWith('org-test', 'actor', expect.objectContaining({
      reminderLeadDays: reminderLeadDays ?? 0,
    }), undefined, 'Asia/Kolkata');
  }
  expect(getUserNotificationPreferences).toHaveBeenCalledTimes(1);
});

test('the important date edit endpoint rejects broken input and returns safe conflicts', async () => {
  const params = Promise.resolve({ id: 'date' });
  expect((await editDate(request('{'), { params })).status).toBe(400);
  expect((await editDate(request('{"unknown":"field"}'), { params })).status).toBe(400);
  expect(updateImportantDate).not.toHaveBeenCalled();
  jest.mocked(updateImportantDate).mockRejectedValueOnce({ code: 'P2025' }).mockRejectedValueOnce(new Error('private detail'));
  const edit = () => editDate(request('{"title":"new"}'), { params });
  expect((await edit()).status).toBe(409);
  const response = await edit();
  expect(response.status).toBe(500);
  expect(await response.text()).not.toContain('private detail');
});
