import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import parsePdf from 'pdf-parse/lib/pdf-parse.js';
import { fixtureEnvironment, launch, stop, until } from '../phase-zero-local.mjs';
import { createPilot } from './server.mjs';
import { packets, renewalReview } from './fixtures.mjs';
import { assignments, scorePilot, timeLimitSeconds } from './score.mjs';

const output = resolve(process.argv[2] ?? '.cache/evolution/phase-five-pilot-evidence');
const executable = process.env.PHASE0_CHROMIUM;
assert.ok(executable, 'Set PHASE0_CHROMIUM to the installed Chromium executable');
await mkdir(output, { recursive: true });
const server = await createPilot();
const materialRequests = [];
server.on('request', request => {
  if (request.url?.startsWith('/materials/')) materialRequests.push(request.url);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
const results = { fixturePackets: 0, checks: [], screenshots: [] };
const profile = join(output, `chromium-${process.pid}`);
let child;
const sessions = [];

async function get(route) {
  const response = await fetch(origin + route, { signal: AbortSignal.timeout(5_000) });
  assert.equal(response.status, 200);
  return response;
}

const endpoint = (packet, run) => `/api/review?packet=${packet}&run=${run}`;
const read = async (packet, run) => (await get(endpoint(packet, run))).json();
const post = (run, state, action, date, packet = 'A') => fetch(origin + endpoint(packet, run), {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ reviewId: state.review.id, revision: state.revision, action, date }),
  signal: AbortSignal.timeout(5_000),
});

async function connect(target) {
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await Promise.race([once(socket, 'open'), once(socket, 'error').then(() => { throw new Error('CDP connection failed'); })]);
  sessions.push(socket);
  const errors = [];
  const pending = new Map();
  let sequence = 0;
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
    pending.get(message.id)?.(message);
  });
  function command(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++sequence;
      const timer = setTimeout(() => { pending.delete(id); reject(new Error('Chromium command timed out: ' + method)); }, 15_000);
      pending.set(id, reply => {
        clearTimeout(timer);
        pending.delete(id);
        if (reply.error) reject(new Error(reply.error.message));
        else resolve(reply.result);
      });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }
  async function evaluate(expression) {
    const result = await command('Runtime.evaluate', { expression, returnByValue: true });
    assert.ok(!result.exceptionDetails, 'Chromium expression failed');
    return result.result.value;
  }
  await command('Page.enable');
  await command('Runtime.enable');
  return { command, evaluate, errors };
}

async function enter(tab) {
  await tab.command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', text: '\r', windowsVirtualKeyCode: 13 });
  await tab.command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
}

try {
  for (const packet of Object.values(packets)) {
    const { review } = await read(packet.id, 'api-evidence');
    for (const span of [review.before, ...review.alternatives]) {
      const source = packet.documents.find(document => document.key === span.document);
      assert.equal(source.pages.join('\n\n').slice(span.start, span.end), span.quote);
      const response = await get(`/materials/${packet.id}/${span.document}.pdf`);
      const pages = [];
      await parsePdf(new Uint8Array(await response.arrayBuffer()), { async pagerender(page) {
        const { items } = await page.getTextContent();
        pages[page.pageNumber - 1] = items.map(item => item.str).join(' ');
        return '';
      } });
      assert.ok(pages[span.page - 1].includes(span.quote), 'PDF page contains the exact quoted clause');
    }
    const ics = await (await get(`/materials/${packet.id}/calendar.ics`)).text();
    assert.equal(ics.match(/BEGIN:VEVENT/g).length, 2);
    assert.match(ics, new RegExp(review.target.date.replaceAll('-', '')));
    assert.equal(renewalReview({ ...packet, documents: [...packet.documents, packet.documents[1]] }).after, null);
    results.fixturePackets++;
  }
  const run = 'api-decisions';
  const start = await read('A', run);
  assert.equal((await post(run, start, 'correct', '2031-02-30')).status, 400);
  assert.equal((await post(run, start, 'defer')).status, 200);
  const deferred = await read('A', run);
  assert.deepEqual(deferred.reminders, start.reminders);
  assert.equal((await post(run, deferred, 'correct', '2031-03-04')).status, 200);
  const corrected = await read('A', run);
  assert.equal(corrected.reminders[0].date, '2031-03-04');
  assert.equal((await post(run, corrected, 'undo')).status, 200);
  const restored = await read('A', run);
  assert.deepEqual(restored.reminders, start.reminders);
  assert.equal((await post(run, restored, 'reject')).status, 200);
  assert.equal((await post(run, restored, 'approve')).status, 409);
  assert.deepEqual((await read('A', run)).reminders, start.reminders);
  assert.equal((await read('A', 'other-session')).revision, 0);
  const ambiguous = await read('C', 'api-conflict');
  assert.equal(ambiguous.review.after, null);
  assert.equal(ambiguous.review.alternatives.length, 2);
  assert.equal((await post('api-conflict', ambiguous, 'approve', undefined, 'C')).status, 409);
  assert.equal((await post('api-conflict', ambiguous, 'correct', '2031-03-08', 'C')).status, 409);
  assert.equal((await post('api-conflict', ambiguous, 'defer', undefined, 'C')).status, 200);
  assert.deepEqual((await read('C', 'api-conflict')).reminders, ambiguous.reminders);
  results.checks.push('Exact PDF quotations resolve in all three packets. The alternate vehicle is excluded and conflicting endorsements can be deferred without a calendar write.',
    'A correction and undo affect one existing reminder. Deferral, rejection and stale replay keep the calendar intact.');

  const artificialRows = Object.entries(assignments).flatMap(([participant, pair]) => pair.map(([arm, packet], index) => ({
    participant, trial: index + 1, packet, arm, seconds: arm === 'prototype' ? 40 : 80, completed: true, assisted: false,
    reminder: packet + '-renewal', before: packet === 'A' ? '2031-03-12' : '2031-04-18',
    after: packet === 'A' ? '2031-03-05' : '2031-04-08', controllingDocument: 'endorsement', controllingPage: 2, falseUpdates: 0,
  })));
  assert.equal(scorePilot([]).gate, 'UNVERIFIED');
  assert.equal(scorePilot(artificialRows).gate, 'PASSED');
  const misses = artificialRows.map(row => row.arm === 'prototype' ? {
    ...row, completed: false, seconds: timeLimitSeconds, reminder: null, before: null, after: null, controllingDocument: null, controllingPage: null,
  } : row);
  assert.equal(scorePilot(misses).gate, 'FAILED');
  assert.throws(() => scorePilot([artificialRows[0], artificialRows[0]]), /Duplicate trial/);
  results.checks.push('Scorer dry run covered incomplete, passing, failing and duplicate observations using generated values.');

  child = launch(executable, ['--headless=new', '--disable-gpu', '--remote-debugging-port=0', '--no-first-run',
    '--disable-background-networking', '--remote-debugging-address=127.0.0.1', `--user-data-dir=${profile}`, 'about:blank'],
  output, fixtureEnvironment(), join(output, 'chromium.log'));
  const port = await until('Chromium debugger', async () => {
    const content = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '');
    return Number(content.split('\n')[0]);
  }, 15_000);
  const debuggerOrigin = 'http://127.0.0.1:' + port;
  const targets = await (await fetch(debuggerOrigin + '/json/list')).json();
  const second = await (await fetch(debuggerOrigin + '/json/new?about:blank', { method: 'PUT' })).json();
  const tabs = await Promise.all([connect(targets.find(target => target.type === 'page')), connect(second)]);
  const url = origin + '/?packet=A&run=browser';
  const loaded = tab => until('Review loaded', () => tab.evaluate("!document.querySelector('#change')?.hidden && document.querySelector('#review')?.dataset.decision"), 10_000);
  await Promise.all(tabs.map(async tab => {
    await tab.command('Page.navigate', { url });
    assert.equal(await loaded(tab), 'pending');
  }));
  const [first, stale] = tabs;
  assert.equal(await first.evaluate("document.querySelector('#review').hidden"), true);
  await stale.evaluate("document.querySelector('#change').click()");
  await first.command('Page.bringToFront');
  await first.evaluate("document.querySelector('#change').focus()");
  await enter(first);
  await until('Change selected', () => first.evaluate("document.querySelector('#change').getAttribute('aria-expanded') === 'true'"), 10_000);
  assert.match(await first.evaluate("document.querySelector('#preview').textContent"), /12 March 2031.*5 March 2031/);
  assert.equal((await read('A', 'browser')).revision, 0, 'Viewing the proposed reminder change leaves the calendar intact');
  for (const width of [320, 390, 768, 1440]) {
    await first.command('Emulation.setDeviceMetricsOverride', { width, height: 960, deviceScaleFactor: 1, mobile: false });
    assert.equal(await first.evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
    if (width <= 390) {
      await first.evaluate("document.querySelector('[data-side-control=before]').click()");
      assert.equal(await first.evaluate("document.querySelector('[data-pane=after]').getClientRects().length"), 0);
      await first.evaluate("document.querySelector('[data-side-control=after]').click()");
      assert.equal(await first.evaluate("document.querySelector('[data-side-control=after]').getAttribute('aria-pressed')"), 'true');
      assert.equal(await first.evaluate("document.querySelector('[data-pane=before]').getClientRects().length"), 0);
      assert.match(await first.evaluate("document.querySelector('#change-summary').textContent"), /5 March 2031/);
    } else {
      assert.equal(await first.evaluate("Array.from(document.querySelectorAll('[data-pane]')).every(pane => pane.getClientRects().length > 0)"), true);
    }
    const file = `pilot-${width}.png`;
    const { data } = await first.command('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(output, file), Buffer.from(data, 'base64'));
    results.screenshots.push(file);
  }
  const sourcePath = '/materials/A/endorsement.pdf';
  const sourceLink = origin + sourcePath + '#page=2';
  assert.equal(await first.evaluate("document.querySelector('#after-passages a').href"), sourceLink);
  const requestsBefore = materialRequests.length;
  await first.evaluate("document.querySelector('#after-passages a').focus()");
  await enter(first);
  await until('Browser requested cited PDF', () => materialRequests.slice(requestsBefore).includes(sourcePath), 10_000);
  await first.command('Page.bringToFront');
  await first.evaluate('document.querySelector("[data-action=approve]").focus()');
  await enter(first);
  await until('Keyboard approval', () => first.evaluate("document.querySelector('#saved-date').dataset.date === '2031-03-05'"), 10_000);
  await stale.evaluate('document.querySelector("[data-action=approve]").click()');
  await until('Stale tab conflict', () => stale.evaluate("document.querySelector('#status').textContent.includes('another tab')"), 10_000);
  await stale.command('Page.reload');
  assert.equal(await loaded(stale), 'approved');
  assert.equal(await stale.evaluate("document.querySelector('#change').getAttribute('aria-expanded')"), 'true');
  assert.equal(await stale.evaluate("document.querySelector('#saved-date').dataset.date"), '2031-03-05');
  const committed = await read('A', 'browser');
  assert.equal(committed.history.length, 1);
  assert.deepEqual(committed.reminders, [
    { ...packets.A.reminders[0], date: '2031-03-05' }, packets.A.reminders[1],
  ]);
  await first.command('Page.navigate', { url: origin + '/?packet=C&run=browser-conflict' });
  await until('Conflict packet loaded', () => first.evaluate("document.querySelector('#change-summary')?.textContent === 'Conflicting endorsements'"), 10_000);
  assert.equal(await loaded(first), 'pending');
  await first.evaluate("document.querySelector('#change').click()");
  assert.equal(await first.evaluate("document.querySelectorAll('#after-passages mark').length"), 2);
  assert.equal(await first.evaluate("document.querySelector('[data-action=approve]').hidden"), true);
  const conflictShot = await first.command('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(output, 'pilot-ambiguous.png'), Buffer.from(conflictShot.data, 'base64'));
  results.screenshots.push('pilot-ambiguous.png');
  await first.evaluate("document.querySelector('[data-action=defer]').click()");
  await until('Conflict deferred', () => first.evaluate("document.querySelector('#review').dataset.decision === 'deferred'"), 10_000);
  assert.deepEqual((await read('C', 'browser-conflict')).reminders, packets.C.reminders);
  for (const tab of tabs) assert.deepEqual(tab.errors, []);
  results.checks.push('Chromium selected the highlighted change with the keyboard, kept it in context when switching mobile passages, displayed both desktop panes and opened the cited PDF.',
    'The preview left the calendar untouched. Approval persisted after reload, a stale tab rejected the duplicate, and deferring conflicting evidence kept the original dates.');
  results.study = scorePilot([]);
  console.log(JSON.stringify(results, null, 2));
  await writeFile(join(output, 'pilot.json'), JSON.stringify(results, null, 2));
} finally {
  for (const socket of sessions) socket.close();
  stop(child);
  server.close();
}
