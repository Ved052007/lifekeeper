import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fixtureEnvironment, identityHeader, launch, stop, until } from './phase-zero-local.mjs';

export async function browserReplay({ executable, output, origin, nonce, documentId, legacy, evidencePack }) {
  const profile = path.join(output, `chromium-${process.pid}${evidencePack ? '-pack' : ''}`);
  const child = launch(executable, ['--headless=new', '--disable-gpu', '--remote-debugging-port=0', '--no-first-run',
    '--disable-background-networking', '--disable-extensions', '--remote-debugging-address=127.0.0.1',
    `--user-data-dir=${profile}`, 'about:blank'], output, fixtureEnvironment(), path.join(output, evidencePack ? 'chromium-pack.log' : 'chromium.log'));
  let ws;
  const errors = [];
  const pending = new Map();
  let commandId = 0;
  try {
    const debuggerPort = await until('Chromium DevTools', () => {
      assert.ok(child.pid && child.exitCode === null, 'Chromium exited');
      try { return Number(readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]); }
      catch (error) { if (error.code !== 'ENOENT') throw error; return false; }
    }, 20000);
    const debuggerOrigin = `http://127.0.0.1:${debuggerPort}`;
    const targets = await (await fetch(`${debuggerOrigin}/json/list`, { signal: AbortSignal.timeout(5000) })).json();
    const target = targets.find(entry => entry.type === 'page');
    assert.ok(target, 'Chromium page target missing');
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', () => reject(new Error('Chromium WebSocket failed')), { once: true });
    });
    ws.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
      pending.get(message.id)?.(message);
    });
    function command(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++commandId;
        const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Chromium timeout: ${method}`)); }, method === 'Page.navigate' ? 90000 : 20000);
        pending.set(id, reply => {
          clearTimeout(timer);
          pending.delete(id);
          if (reply.error) reject(new Error(reply.error.message));
          else resolve(reply.result);
        });
        ws.send(JSON.stringify({ id, method, params }));
      });
    }
    async function evaluate(expression) {
      const result = await command('Runtime.evaluate', { expression, returnByValue: true });
      assert.ok(!result.exceptionDetails, 'Chromium page evaluation failed');
      return result.result.value;
    }
    async function press(key, windowsVirtualKeyCode, modifiers = 0) {
      const code = key === ' ' ? 'Space' : key;
      const text = key === 'Enter' ? '\r' : key === ' ' ? ' ' : '';
      const event = { key, code, windowsVirtualKeyCode, nativeVirtualKeyCode: windowsVirtualKeyCode, modifiers };
      await command('Input.dispatchKeyEvent', { ...event, type: text ? 'keyDown' : 'rawKeyDown', text });
      await command('Input.dispatchKeyEvent', { ...event, type: 'keyUp' });
    }
    const screenshots = [];
    async function photos(surface) {
      for (const width of [320, 390, 768, 1440]) {
        await command('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: false });
        // Hide the Next development indicator from captured application surfaces.
        await evaluate("document.querySelector('nextjs-portal')?.setAttribute('hidden','')");
        const [viewport, documentWidth] = await evaluate('[innerWidth, document.documentElement.scrollWidth]');
        const { data } = await command('Page.captureScreenshot', { format: 'png' });
        const file = `${surface}-${width}.png`;
        writeFileSync(path.join(output, file), Buffer.from(data, 'base64'));
        screenshots.push({ surface, width, viewport, documentWidth, file });
        assert.ok(documentWidth <= viewport, `${surface} overflows at ${width}px`);
      }
    }
    await command('Page.enable');
    await command('Runtime.enable');
    await command('Network.enable');
    // Keep the synthetic identity on loopback requests, including Next client navigation.
    await command('Network.setBlockedURLs', { urls: ['https://*', 'http://*'], urlPatterns: [
      { urlPattern: `${origin}/*`, block: false }, { urlPattern: 'https://*', block: true }, { urlPattern: 'http://*', block: true },
    ] });
    await command('Network.setCookie', { name: identityHeader, value: `${nonce}:editor`, url: origin, httpOnly: true, sameSite: 'Strict' });
    if (evidencePack) {
      await command('Page.navigate', { url: `${origin}/records/evidence-packs?${new URLSearchParams({ collectionId: evidencePack })}` });
      const reviewButton = "Array.from(document.querySelectorAll('li')).find(node => node.textContent.includes('Review and reselect the original to include it in an export.'))?.querySelector('button')";
      await until('Original selection requires review', () => evaluate(`Boolean(${reviewButton})`));
      assert.equal(await evaluate("document.querySelector('[aria-labelledby=export-title]').textContent.includes('Original file')"), false);
      await evaluate(`(${reviewButton}).focus()`);
      await press('Enter', 13);
      await until('Reselection editor', () => evaluate("document.querySelector('[aria-label=\"Evidence selection\"]')?.textContent.includes('Select original unchanged')"));
      await photos('pack-original-review');
      assert.deepEqual(errors, [], 'Uncaught browser exceptions');
      return { keyboard: ['Enter'], screenshots };
    }
    await command('Page.navigate', { url: `${origin}/documents/inbox?id=${encodeURIComponent(documentId)}` });
    const version = 'document.querySelector(\'[aria-label="Possible policy versions"] a\')';
    await until('Inbox comparison link', () => evaluate(`Boolean(${version})`));
    await photos('review');
    await evaluate(`(${version}).focus()`);
    await press('Tab', 9);
    assert.equal(await evaluate(`document.activeElement === ${version}`), false);
    await press('Tab', 9, 8);
    assert.equal(await evaluate(`document.activeElement === ${version}`), true);
    await press('Enter', 13);
    await until('comparison navigation and changed premium', () => evaluate("location.pathname.endsWith('/compare') && document.body.textContent.includes('470.00')"));
    await photos('comparison');
    const save = "Array.from(document.querySelectorAll('button')).find(button => button.textContent.trim() === 'Save to version history')";
    await until('enabled comparison save button', () => evaluate(`Boolean(${save} && !(${save}).disabled)`));
    await evaluate(`(${save}).focus()`);
    assert.equal(await evaluate(`document.activeElement === ${save}`), true);
    await press(' ', 32);
    await until('saved comparison confirmation', async () => {
      const alert = await evaluate("document.querySelector('[role=alert]')?.textContent");
      assert.ok(!alert, alert);
      return evaluate("document.body.textContent.includes('Saved to version history')");
    }, 20000);
    if (legacy) {
      await command('Page.navigate', { url: `${origin}/documents/${legacy.id}` });
      const preview = "Array.from(document.querySelectorAll('button')).find(button => button.textContent.trim() === 'File Preview')";
      await until('legacy text preview', async () => {
        await evaluate(`(${preview})?.click()`);
        return evaluate(`Array.from(document.querySelectorAll('pre')).some(node => node.offsetHeight > 0 && node.textContent.includes(${JSON.stringify(legacy.text)}))`);
      });
      await photos('legacy-document');
    }
    assert.deepEqual(errors, [], 'Uncaught browser exceptions');
    return { browser: (await (await fetch(`${debuggerOrigin}/json/version`)).json()).Browser, keyboard: ['Tab', 'Shift+Tab', 'Enter', 'Space'], screenshots };
  } finally {
    ws?.close();
    stop(child);
  }
}
