import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

// Evaluation only. No application or provider configuration is read by the worker.
export async function learnedIndex(sources, directory) {
  const child = spawn(process.env.RETRIEVAL_PYTHON || 'python', ['-u', fileURLToPath(new URL('./local-models.py', import.meta.url)), directory], {
    stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true,
  });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const allowed = new Set(sources.map(row => row.id));
  let failure;
  child.on('error', error => { failure = error; });
  child.stdin.on('error', error => { failure = error; });
  async function send(value) {
    const timer = setTimeout(() => child.kill(), 60_000);
    try {
      child.stdin.write(JSON.stringify(value) + '\n');
      const line = await lines.next();
      if (failure) throw failure;
      if (line.done) throw Error('CPU inference worker exited before returning results');
      return JSON.parse(line.value);
    } finally {
      clearTimeout(timer);
    }
  }
  try {
    const ready = await send(Object.fromEntries(sources.map(row => [row.id, row.title + '\n' + row.text])));
    assert.deepEqual(ready, { rows: sources.length, dimensions: 384 });
    return {
      async rank(question, candidates) {
        const ids = await send({ question, candidates });
        assert(Array.isArray(ids) && ids.every(id => allowed.has(id)));
        assert.equal(ids.length, new Set(ids).size);
        if (candidates) assert.deepEqual(new Set(ids), new Set(candidates));
        return ids;
      },
      close: () => child.stdin.end(),
    };
  } catch (error) {
    child.kill();
    throw error;
  }
}
