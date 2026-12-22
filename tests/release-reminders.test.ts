import { reminderDate } from '@/lib/ai/assistant/reminder-date';
import { sendReminderEmail } from '@/lib/reminders/email';

test('calendar days resolve in the account time zone and explicit offsets are respected', () => {
  const now = new Date('2026-12-31T21:00:00Z');
  expect(reminderDate('tomorrow', 'Asia/Kolkata', now)).toBe('2027-01-02T00:00:00.000Z');
  expect(reminderDate('in 3 days', 'America/New_York', now)).toBe('2027-01-03T00:00:00.000Z');
  expect(reminderDate('on 2028-02-29')).toBe('2028-02-29T00:00:00.000Z');
  expect(reminderDate('on 2027-06-15T09:00+05:30')).toBe('2027-06-15T03:30:00.000Z');
});
test.each(['tomorrow', 'sometime', '2027-01-01T24:00Z', 'on 2027-02-29', '2028-01-01 or 2028-01-02', '2028-01-01 at 10am'])(
  'asks for clarification instead of guessing %s', message => expect(reminderDate(message)).toBeNull()
);
test('email requires a configured sender and an actual provider receipt', async () => {
  const env = process.env;
  const fetchMock = jest.spyOn(globalThis, 'fetch');
  try {
    process.env = { ...env, RESEND_API_KEY: '', REMINDER_EMAIL_FROM: 'test@example.test' };
    const send = () => sendReminderEmail('recipient@example.test', 'Reminder', 'unique-key');
    await expect(send()).rejects.toThrow('not configured');
    expect(fetchMock).not.toHaveBeenCalled();
    process.env.RESEND_API_KEY = 'fixture';
    fetchMock.mockResolvedValueOnce(Response.json({}, { status: 503 }))
      .mockResolvedValueOnce(Response.json({})).mockResolvedValueOnce(Response.json({ id: 'receipt' }));
    await expect(send()).rejects.toThrow('rejected');
    await expect(send()).rejects.toThrow('receipt');
    await expect(send()).resolves.toBe('receipt');
    expect(fetchMock).toHaveBeenLastCalledWith('https://api.resend.com/emails', expect.objectContaining({
      headers: expect.objectContaining({ 'Idempotency-Key': 'unique-key' }),
    }));
  } finally {
    process.env = env;
    fetchMock.mockRestore();
  }
});
