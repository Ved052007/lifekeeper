export function reminderEmailConfigured() {
  return Boolean(process.env.RESEND_API_KEY?.trim() && process.env.REMINDER_EMAIL_FROM?.trim());
}

/** Provider acceptance is distinct from delivery to an inbox. */
export async function sendReminderEmail(to: string, text: string, key: string): Promise<string> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.REMINDER_EMAIL_FROM?.trim();
  if (!apiKey || !from) throw new Error('Reminder email is not configured');
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(10_000),
    headers: {
      Authorization: 'Bearer ' + apiKey,
      'Content-Type': 'application/json',
      'Idempotency-Key': key,
    },
    body: JSON.stringify({ from, to: [to], subject: 'Lifekeeper reminder', text }),
  });
  if (!response.ok) throw new Error('Email provider rejected the request');
  const receipt: unknown = await response.json();
  if (!receipt || typeof receipt !== 'object' || !('id' in receipt) ||
      typeof receipt.id !== 'string' || !receipt.id.trim()) throw new Error('Missing email receipt');
  return receipt.id;
}
