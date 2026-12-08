import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { calendar, packets, renewalReview } from './fixtures.mjs';

async function pdf(source) {
  const document = await PDFDocument.create({ updateMetadata: false });
  document.setTitle(source.title);
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (const [index, text] of source.pages.entries()) {
    const page = document.addPage();
    page.drawText(text, { x: 52, y: 748, size: 12, lineHeight: 23, font });
    page.drawText(`Page ${index + 1} of ${source.pages.length}`, { x: 52, y: 52, size: 10, font });
  }
  return Buffer.from(await document.save());
}

function send(response, status, mime, body) {
  response.writeHead(status, {
    'Content-Type': mime, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    ...(mime.startsWith('text/html') && {
      'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    }),
  }).end(body);
}

const json = (response, status, value) => send(response, status, 'application/json; charset=utf-8', JSON.stringify(value));
const date = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
};

async function body(request) {
  let length = 0;
  const chunks = [];
  for await (const chunk of request) {
    length += chunk.length;
    if (length > 1024) return null;
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function transition(state, intent) {
  const { review, decision, revision, reminders } = state;
  if (!intent || intent.reviewId !== review.id || intent.revision !== revision) return [409, { error: 'This review changed in another tab. Reload to see the saved decision.' }];
  const { action } = intent;
  const update = action === 'approve' || action === 'correct';
  const undo = action === 'undo';
  const open = ['pending', 'deferred', 'undone'].includes(decision);
  if (undo ? !['approved', 'corrected'].includes(decision) : !open) return [409, { error: 'This review has already been decided.' }];
  if (!update && !undo && action !== 'defer' && action !== 'reject') return [400, { error: 'Unknown decision.' }];
  if (update && !review.after) return [409, { error: 'The controlling deadline needs review before a reminder can change.' }];
  if (action === 'correct' && !date(intent.date)) return [400, { error: 'Use a valid calendar date.' }];
  const committedDate = action === 'correct' ? intent.date : undo ? review.before.date : update ? review.after.date : null;
  const nextDecision = { approve: 'approved', correct: 'corrected', undo: 'undone', defer: 'deferred', reject: 'rejected' }[action];
  const next = {
    ...state, decision: nextDecision, revision: revision + 1,
    reminders: update || undo
      ? reminders.map(reminder => reminder.id === review.target.id ? { ...reminder, date: committedDate } : reminder)
      : reminders,
    history: [...state.history, {
      decision: nextDecision, revision: revision + 1, writtenDate: update || undo ? committedDate : null,
      reminderId: review.target.id,
    }],
  };
  return [200, next];
}

export async function createPilot() {
  const states = new Map();
  const files = new Map([
    ['/app.html', ['text/html; charset=utf-8', await readFile(new URL('app.html', import.meta.url))]],
    ['/app.mjs', ['text/javascript; charset=utf-8', await readFile(new URL('app.mjs', import.meta.url))]],
  ]);
  for (const packet of Object.values(packets)) {
    await Promise.all(packet.documents.map(async document => {
      files.set(`/materials/${packet.id}/${document.key}.pdf`, ['application/pdf', await pdf(document)]);
    }));
    files.set(`/materials/${packet.id}/calendar.ics`, ['text/calendar; charset=utf-8', calendar(packet)]);
  }

  return createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? '/', 'http://localhost');
      const path = url.pathname === '/' ? '/app.html' : url.pathname;
      const file = files.get(path);
      if (request.method === 'GET' && file) return send(response, 200, ...file);
      if (path !== '/api/review') return json(response, 404, { error: 'File unavailable.' });
      const { packet, run } = Object.fromEntries(url.searchParams);
      if (!Object.hasOwn(packets, packet) || !/^[a-z0-9-]{1,32}$/i.test(run ?? '')) {
        return json(response, 400, { error: 'Open the packet link provided by the facilitator.' });
      }
      const fixture = packets[packet];
      const key = packet + '/' + run;
      const getState = () => states.get(key) ?? {
        review: renewalReview(fixture), reminders: fixture.reminders, decision: 'pending', revision: 0, history: [],
        vehicle: fixture.vehicle, insurer: fixture.insurer, policyNumber: fixture.number,
      };
      if (request.method === 'GET') return json(response, 200, getState());
      if (request.method !== 'POST') return json(response, 405, { error: 'Method unavailable.' });
      if (request.headers['content-type'] !== 'application/json' ||
          (request.headers.origin && request.headers.origin !== 'http://' + request.headers.host)) {
        return json(response, 415, { error: 'Use the local pilot page.' });
      }
      const intent = await body(request).catch(() => null);
      if (!intent) return json(response, 400, { error: 'Review decision is invalid.' });
      // Apply the revision check and fixture update without yielding after reading the current state.
      const [status, result] = transition(getState(), intent);
      if (status === 200) states.set(key, result);
      return json(response, status, result);
    } catch {
      if (!response.headersSent) json(response, 500, { error: 'Pilot request failed.' });
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2] ?? 4185);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Use a valid local port.');
  const server = await createPilot();
  server.listen(port, '127.0.0.1', () => console.log(`Renewal pilot at http://127.0.0.1:${port}/?packet=A&run=demo`));
}
