import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fixtureEnvironment, identityHeader, launch, stop, until } from './phase-zero-local.mjs';

export async function browserReplay({ executable, output, origin, nonce, documentId, legacy, evidencePack, integrated, emptyVault, capacitySurfaces, approval, intake }) {
  const variant = intake ? '-intake' : approval ? '-approval' : capacitySurfaces ? `-capacity-${capacitySurfaces[0].name}` : emptyVault ? '-empty' : integrated ? '-integrated' : evidencePack ? '-pack' : '';
  const profile = path.join(output, `chromium-${process.pid}${variant}`);
  const child = launch(executable, ['--headless=new', '--disable-gpu', '--remote-debugging-port=0', '--no-first-run',
    '--disable-background-networking', '--disable-extensions', '--remote-debugging-address=127.0.0.1',
    `--user-data-dir=${profile}`, 'about:blank'], output, fixtureEnvironment(), path.join(output, `chromium${variant}.log`));
  let ws;
  const errors = [];
  const pending = new Map();
  let fileChooserOpened = false;
  let commandId = 0;
  try {
    const debuggerPort = await until('Chromium DevTools', () => {
      assert.ok(child.pid && child.exitCode === null, 'Chromium exited');
      try { return Number(readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]); }
      catch (error) {
        // Windows can briefly lock this file while Chromium publishes its port.
        if (!['ENOENT', 'EBUSY'].includes(error.code)) throw error;
        return false;
      }
    }, 20000);
    const debuggerOrigin = `http://127.0.0.1:${debuggerPort}`;
    // The debugging port can be published before the first page is ready.
    const target = await until('Chromium page target', async () => {
      assert.equal(child.exitCode, null, 'Chromium exited during startup');
      const response = await fetch(`${debuggerOrigin}/json/list`, { signal: AbortSignal.timeout(5000) });
      assert.ok(response.ok, 'DevTools target lookup failed');
      const targets = await response.json();
      return targets.find(entry => entry.type === 'page' && entry.webSocketDebuggerUrl);
    }, 20000);
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', () => reject(new Error('Chromium WebSocket failed')), { once: true });
    });
    ws.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
      if (message.method === 'Page.fileChooserOpened') fileChooserOpened = true;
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
    if (intake) {
      async function submit(label) {
        const button = `Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === ${JSON.stringify(label)} && !b.disabled)`;
        await until(label, () => evaluate(`Boolean(${button})`));
        await evaluate(`(${button}).focus()`);
        await press('Enter', 13);
      }
      async function choose(files) {
        const { root } = await command('DOM.getDocument');
        const { nodeId } = await command('DOM.querySelector', { nodeId: root.nodeId,
          selector: files.length === 1 ? 'input[type=file]' : 'input[type=file][multiple][aria-label="Document files"]' });
        assert.ok(nodeId, 'Expected file input');
        await command('DOM.setFileInputFiles', { nodeId, files });
      }
      await command('Page.navigate', { url: origin + '/onboarding' });
      const step = n => until('Onboarding step ' + n, () =>
        evaluate(`document.readyState === 'complete' && document.querySelector('progress')?.value === ${n}`));
      await step(1);
      for (const n of [2, 3]) { await submit('Continue'); await step(n); }
      await evaluate(`(() => {
        const original = window.fetch;
        window.fetch = function(url, options) {
          if (url !== '/api/v1/documents/upload' || options?.method !== 'POST') return original.apply(this, arguments);
          window.fetch = original;
          return Promise.resolve(Response.json({error: 'Synthetic intake outage'}, {status: 503}));
        };
      })()`);
      await choose([intake[0]]);
      await until('Onboarding outage', () => evaluate("document.body.innerText.includes('Synthetic intake outage')"));
      assert.equal(await evaluate("document.querySelector('input[type=file]').value"), '');
      await choose([intake[0]]);
      await until('Same file accepted', () => evaluate("document.body.innerText.includes('Document securely deposited!')"));
      await photos('onboarding-retry');
      for (const n of [4, 5, 6]) { await submit('Continue'); await step(n); }
      assert.equal(await evaluate("localStorage.getItem('lifekeeper_onboarding_completed')"), null);
      await submit('Enter Dashboard');
      await until('Dashboard after onboarding', () => evaluate("location.pathname === '/dashboard'"));
      assert.equal(await evaluate("localStorage.getItem('lifekeeper_onboarding_completed')"), 'true');
      await command('Page.navigate', { url: origin + '/documents' });
      await until('Deposited PDF in Vault', () => evaluate("document.body.innerText.includes('Intake-retry.pdf')"));
      await submit('Upload Document');
      await until('Batch input', () => evaluate("Boolean(document.querySelector('input[type=file][multiple]'))"));
      await choose(intake.slice(1));
      await submit('Upload 2 Files');
      await until('Both batch documents in Vault', () => evaluate(
        "!document.querySelector('[role=dialog]') && ['Batch-A.txt','Batch-B.txt'].every(name => document.body.innerText.includes(name))"));
      assert.deepEqual(errors, [], 'Uncaught browser exceptions');
      return { sameFileRetry: true, dashboard: true, batch: 2, screenshots };
    }
    if (approval) {
      const { id, dates } = approval;
      const field = key => `document.querySelector('input[id$="-${key}-date"]')`;
      const button = title => `Array.from(document.querySelectorAll('button')).find(item => item.textContent.trim() === ${JSON.stringify(title)} && !item.disabled)`;
      async function submit(title) {
        await until(title, () => evaluate(`Boolean(${button(title)})`));
        await evaluate(`(${button(title)}).focus()`);
        await press('Enter', 13);
      }
      async function change(key, value) {
        await evaluate(`(() => {
          const input = ${field(key)};
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)});
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
        })()`);
      }
      await command('Page.navigate', { url: origin + '/documents/' + id });
      await until('Editable deadline fields', () => evaluate(`document.readyState === 'complete' && ${field('due')}?.readOnly === false`));
      for (const [index, key] of ['due', 'renewal', 'expiration'].entries()) await change(key, dates[index]);
      const preview = `${JSON.stringify(dates)}.every(date => document.body.innerText.includes(date))`;
      await until('All three dates in preview', () => evaluate(preview)).catch(async error => {
        await photos('approval-failure');
        throw error;
      });
      // Fail exactly one submission before it reaches the server. Retry uses the real endpoint.
      await evaluate(`(() => {
        const original = window.fetch;
        window.fetch = function(url, options) {
          if (url !== '/api/v1/documents/${id}/intelligence/approve' || options?.method !== 'POST') return original.apply(this, arguments);
          window.fetch = original;
          return Promise.resolve(Response.json({ error: 'Synthetic transient failure' }, { status: 503 }));
        };
      })()`);
      const approve = 'Approve & Create Records';
      await submit(approve);
      await until('Retry feedback', () => evaluate("document.body.innerText.includes('Synthetic transient failure')"));
      assert.equal(await evaluate(preview), true);
      await submit(approve);
      await until('Visible created reminder count', () => evaluate("document.body.innerText.includes('Approved. Created 3 reminders')"));
      await photos('approval-count');
      await submit('Edit document details');
      await until('Deadline editing', () => evaluate(`${field('due')}.readOnly === false`));
      await change('due', dates[1]);
      await submit('Save document details');
      await until('Existing reminders retained', () => evaluate("document.body.innerText.includes('Existing records and reminders are unchanged.')"));
      await evaluate("localStorage.setItem('theme', 'dark')");
      await command('Page.reload', { ignoreCache: true });
      await until('Dark document review', () => evaluate("document.documentElement.classList.contains('dark')"));
      await until('Persisted deadline edit', () => evaluate(`${field('due')}?.readOnly && ${field('due')}.value === '${dates[1]}'`));
      assert.deepEqual(errors, [], 'Uncaught browser exceptions');
      await photos('approval-dark');
      return { retryAfterSimulated503: true, visibleCount: 3, persistedEdit: true, screenshots };
    }
    if (capacitySurfaces) {
      await command('Network.setCacheDisabled', { cacheDisabled: true });
      await command('Page.addScriptToEvaluateOnNewDocument', { source: `
        window.phaseSevenLayoutShifts = [];
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.phaseSevenLayoutShifts.push(entry.value);
        }).observe({ type: 'layout-shift', buffered: true });
      ` });
      const measurements = [];
      for (const { name, route, marker, expectedImages } of capacitySurfaces) {
        if (route === '/') {
          await command('Network.deleteCookies', { name: identityHeader, url: origin });
        } else {
          await command('Network.setCookie', { name: identityHeader, value: `${nonce}:editor`, url: origin, httpOnly: true, sameSite: 'Strict' });
        }
        for (const width of [390, 1440]) {
          await command('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: false });
          await command('Page.navigate', { url: origin + route });
          await until(`${name} rendered`, () => evaluate(`location.pathname === ${JSON.stringify(route)} && document.readyState === 'complete' &&
            document.body.innerText.replace(/\\s+/g, ' ').includes(${JSON.stringify(marker)}) &&
            Array.from(document.images).filter(img => img.src.includes('/images/evolution/')).every(img => img.complete)`));
          const result = await evaluate(`(() => {
            const assets = performance.getEntriesByType('resource').filter(entry => new URL(entry.name).origin === location.origin);
            const editorial = assets.filter(entry => new URL(entry.name).pathname.startsWith('/images/evolution/'));
            return {
              transferBytes: assets.reduce((sum, entry) => sum + entry.transferSize, 0),
              scriptBytes: assets.filter(entry => new URL(entry.name).pathname.endsWith('.js')).reduce((sum, entry) => sum + entry.encodedBodySize, 0),
              editorial: editorial.map(entry => ({ file: new URL(entry.name).pathname, bytes: entry.encodedBodySize })),
              layoutShiftsWithoutInput: window.phaseSevenLayoutShifts,
            };
          })()`);
          assert.deepEqual(result.editorial.map(image => image.file).sort(), expectedImages, `${name} editorial resources`);
          measurements.push({ name, width, ...result });
        }
      }
      return measurements;
    }
    if (emptyVault) {
      await command('Page.navigate', { url: origin + '/documents' });
      await until('Empty Documents illustration', () => evaluate("Boolean(document.querySelector('img[src$=\"archive-documents.webp\"]')?.naturalWidth)"));
      await photos('phase-six-empty-vault');
      const upload = "Array.from(document.querySelectorAll('main button')).find(item => item.textContent.trim() === 'Upload document')";
      await evaluate(`(${upload}).focus()`);
      await press('Enter', 13);
      const picker = "Array.from(document.querySelectorAll('[role=dialog] button')).find(item => item.textContent.trim() === 'Choose document files')";
      await until('Labeled file picker', () => evaluate(`Boolean(${picker}) && Boolean(document.querySelector('input[type=file][multiple][aria-label="Document files"]'))`));
      await command('Page.setInterceptFileChooserDialog', { enabled: true });
      await evaluate(`(${picker}).focus()`);
      await press('Enter', 13);
      await until('Keyboard opens native file picker', () => fileChooserOpened);
      assert.deepEqual(errors, [], 'Uncaught browser exceptions');
      return { keyboard: ['Enter'], labeledFilePicker: true, screenshots };
    }
    if (integrated) {
      const { collectionId, earlierId, currentId, reminderId } = integrated;
      const visit = route => command('Page.navigate', { url: origin + route });
      const waitFor = (name, expression) => until(name, () => evaluate(expression), 50000);
      const button = label => `Array.from(document.querySelectorAll('button')).find(item => item.textContent.trim() === ${JSON.stringify(label)})`;
      const link = selector => `document.querySelector(${JSON.stringify(selector)})`;
      async function activate(name, expression) {
        await waitFor(name, `Boolean(${expression})`);
        await evaluate(`(${expression}).focus()`);
        await press('Enter', 13);
      }
      await command('Network.deleteCookies', { name: identityHeader, url: origin });
      await visit('/');
      await waitFor('First-use illustration', "Boolean(document.querySelector('figure img')?.naturalWidth)");
      await photos('phase-six-first-use');
      await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await command('Network.setBlockedURLs', { urls: ['https://*', 'http://*'], urlPatterns: [
        { urlPattern: `${origin}/images/evolution/*`, block: true },
        { urlPattern: `${origin}/*`, block: false }, { urlPattern: 'https://*', block: true }, { urlPattern: 'http://*', block: true },
      ] });
      await command('Network.setCacheDisabled', { cacheDisabled: true });
      await command('Page.reload', { ignoreCache: true });
      await waitFor('First-use workflow without imagery', "Boolean(document.querySelector('figure img')?.complete && document.querySelector('figure img').naturalWidth === 0 && document.querySelector('figcaption').textContent.includes('confirm the reminder'))");
      assert.equal(await evaluate("Array.from(document.links).some(a => a.textContent.trim() === 'Create your vault')"), true);
      await command('Network.setBlockedURLs', { urls: ['https://*', 'http://*'], urlPatterns: [
        { urlPattern: `${origin}/*`, block: false }, { urlPattern: 'https://*', block: true }, { urlPattern: 'http://*', block: true },
      ] });
      await command('Network.setCookie', { name: identityHeader, value: `${nonce}:editor`, url: origin, httpOnly: true, sameSite: 'Strict' });
      await visit('/records/actions?view=resolved');
      const resolved = link('ul[aria-label="Resolved actions"] summary');
      const selectionEditor = link('[aria-label="Evidence selection"]');
      await waitFor('Resolved queue', `Boolean(${resolved})`);
      await activate('Open resolved item', resolved);
      await waitFor('Action source and proposed effect', "document.querySelector('details[open]') !== null && document.body.textContent.includes('Why it matters')");
      await photos('phase-six-attention');
      const review = button('Needs review');
      await activate('Change to review filter', review);
      await waitFor('Review view in URL', "new URL(location.href).searchParams.get('view') === 'review'");
      await evaluate('history.back()');
      await waitFor('Browser Back restored filter', `new URL(location.href).searchParams.get('view') === 'resolved' && Boolean(${resolved})`);
      await visit('/records');
      await waitFor('Records client data loaded', "Array.from(document.querySelectorAll('[role=tab]')).some(item => item.textContent.trim() === 'Assets (1)')");
      await activate('Open version timeline', link('#version-timeline > summary'));
      await activate('Expand saved version comparison', link('#version-timeline li details > summary'));
      await waitFor('Corrected reminder deep link', `Boolean(${link(`#version-timeline a[href="/reminders?record=${reminderId}"]`)})`);
      await activate('Open comparison from Records', link(`#version-timeline a[href*="earlierId=${earlierId}"]`));
      await waitFor('Compared source excerpts', "location.pathname.endsWith('/compare') && document.body.textContent.includes('470.00')");
      await photos('phase-six-source');
      const currentSource = link(`a[href="/records/evidence-packs?source=${currentId}"]`);
      await activate('Open evidence packs from policy source', currentSource);
      await activate('Choose incident pack', link(`a[href*="collectionId=${collectionId}"]`));
      await waitFor('Incident review opened in context', `Boolean(${selectionEditor}) && document.body.textContent.includes('outside the recorded policy term')`);
      await activate('Close contextual review', button('Close review'));
      await waitFor('Focus returned to evidence selection heading', "document.activeElement?.id === 'select-evidence-title'");
      const open = "Array.from(document.querySelectorAll('li')).find(node => node.textContent.includes('outside the recorded policy term'))?.querySelector('button')";
      await activate('Reopen stale selection', open);
      await waitFor('Original selection requires confirmation', `Boolean(${button('Select original unchanged')}?.disabled)`);
      await photos('phase-six-pack');
      await command('Emulation.setPageScaleFactor', { pageScaleFactor: 2 });
      assert.equal(await evaluate('visualViewport.scale'), 2);
      await command('Emulation.setPageScaleFactor', { pageScaleFactor: 1 });
      await command('Emulation.setDeviceMetricsOverride', { width: 640, height: 500, deviceScaleFactor: 2, mobile: false });
      assert.equal(await evaluate("window.matchMedia('(prefers-reduced-motion: reduce)').matches"), true);
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
      assert.equal(await evaluate("document.querySelector('[aria-labelledby=export-title]').textContent.match(/Original file/g)?.length"), 1);
      await command('Page.reload', { ignoreCache: true });
      await waitFor('Stale flags survive reload', `document.body.textContent.includes('outside the recorded policy term') && Boolean(${selectionEditor})`);
      assert.deepEqual(errors, [], 'Uncaught browser exceptions');
      return { contentWithoutImages: true, reducedMotion: true, reflowCssWidth: 640, deviceScaleFactor: 2,
        emulatedPageScale: 2, keyboard: ['Enter'], screenshots };
    }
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
    const chat = new URL('/chat', origin);
    chat.searchParams.set('docId', documentId);
    chat.searchParams.set('prompt', 'Find premium AG-426918');
    await command('Page.navigate', { url: chat.href });
    const send = "document.querySelector('[aria-label=\"Send query\"]')";
    await until('Selected source chat ready for keyboard submit', () =>
      evaluate('Boolean(' + send + ') && !(' + send + ').disabled'));
    assert.equal(await evaluate("document.querySelector('textarea[aria-label]')?.value"), chat.searchParams.get('prompt'));
    assert.equal(await evaluate("location.search"), chat.search);
    await evaluate('(' + send + ').focus()');
    await press('Enter', 13);
    const citation = "document.querySelector('a[href*=\"?span=\"]')";
    await until('Chat citation', () => evaluate('Boolean(' + citation + ')'));
    assert.equal(await evaluate('(' + citation + ').pathname'), '/documents/' + documentId);
    await photos('assistant-citation');
    await evaluate('(' + citation + ').focus()');
    await press('Enter', 13);
    await until('Verified renewal quote on the selected document', () =>
      evaluate("document.getElementById('source-passage')?.textContent.includes('470.00')"));
    await photos('verified-passage');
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
