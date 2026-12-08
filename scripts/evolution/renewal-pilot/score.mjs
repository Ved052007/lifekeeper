import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const timeLimitSeconds = 360;
export const assignments = Object.fromEntries([
  [['control', 'A'], ['prototype', 'B']],
  [['prototype', 'A'], ['control', 'B']],
  [['control', 'B'], ['prototype', 'A']],
  [['prototype', 'B'], ['control', 'A']],
].flatMap((pair, group) => [1, 2].map(offset => ['P0' + (group * 2 + offset), pair])));

// Facilitator answer key is independent of the review endpoint and prototype state.
const expected = {
  A: { reminder: 'A-renewal', before: '2031-03-12', after: '2031-03-05' },
  B: { reminder: 'B-renewal', before: '2031-04-18', after: '2031-04-08' },
};
const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2;
};
const fields = new Set(['participant', 'trial', 'arm', 'packet', 'seconds', 'completed', 'assisted', 'reminder', 'before', 'after',
  'controllingDocument', 'controllingPage', 'falseUpdates']);

export function scorePilot(observations) {
  assert.ok(Array.isArray(observations), 'Use an array of observed task results');
  const seen = new Set();
  for (const row of observations) {
    assert.ok(row && typeof row === 'object' && Object.keys(row).every(key => fields.has(key)), 'Use only the structured observation fields');
    const assignment = Object.hasOwn(assignments, row.participant) && assignments[row.participant][row.trial - 1];
    assert.ok(assignment && Number.isInteger(row.trial), 'Invalid participant or trial');
    assert.deepEqual([row.arm, row.packet], assignment, 'Observation disagrees with its assigned order');
    const key = `${row.participant}/${row.trial}`;
    assert.ok(!seen.has(key), 'Duplicate trial in the observations');
    seen.add(key);
    assert.ok(typeof row.completed === 'boolean' && typeof row.assisted === 'boolean', 'Record completion and assistance as booleans');
    assert.ok(Number.isFinite(row.seconds) && row.seconds > 0 && row.seconds <= timeLimitSeconds, 'Record elapsed task time in seconds');
    assert.ok(row.completed || row.seconds === timeLimitSeconds, 'Use the prespecified timeout for incomplete tasks');
    assert.ok(Number.isInteger(row.falseUpdates) && row.falseUpdates >= 0, 'Record observed wrong writes, including corrected ones');
    assert.ok(row.reminder === null || [`${row.packet}-renewal`, `${row.packet}-other`].includes(row.reminder), 'Unknown fixture reminder');
    for (const value of [row.before, row.after]) assert.ok(value === null || /^\d{4}-\d{2}-\d{2}$/.test(value), 'Use an ISO date or null');
    assert.ok([null, 'schedule', 'endorsement', 'other-vehicle'].includes(row.controllingDocument), 'Unknown fixture document');
    assert.ok([null, 1, 2].includes(row.controllingPage), 'Unknown source page');
    const gold = expected[row.packet];
    if (row.reminder !== null && (row.reminder !== gold.reminder || row.after !== gold.after)) {
      assert.ok(row.falseUpdates > 0, 'An observed wrong saved update must be counted');
    }
  }
  if (observations.length !== 16) return { gate: 'UNVERIFIED', observedTasks: observations.length, requiredTasks: 16 };

  const summaries = Object.fromEntries(['control', 'prototype'].map(arm => {
    const rows = observations.filter(row => row.arm === arm);
    return [arm, {
      tasks: rows.length,
      unassistedCorrect: rows.filter(row => {
        const gold = expected[row.packet];
        return row.completed && !row.assisted && row.reminder === gold.reminder && row.before === gold.before &&
          row.after === gold.after && row.controllingDocument === 'endorsement' && row.controllingPage === 2;
      }).length,
      medianSeconds: median(rows.map(row => row.seconds)),
      falseUpdates: rows.reduce((sum, row) => sum + row.falseUpdates, 0),
    }];
  }));
  const criteria = {
    atLeastFiveUnassistedCorrect: summaries.prototype.unassistedCorrect >= 5,
    lowerMedianTime: summaries.prototype.medianSeconds < summaries.control.medianSeconds,
    noMoreFalseUpdates: summaries.prototype.falseUpdates <= summaries.control.falseUpdates,
  };
  return { gate: Object.values(criteria).every(Boolean) ? 'PASSED' : 'FAILED', ...summaries, criteria };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = process.argv[2];
  const observations = file ? JSON.parse(await readFile(file, 'utf8')) : [];
  const report = scorePilot(observations);
  console.log(JSON.stringify(report, null, 2));
  if (report.gate !== 'PASSED') process.exitCode = report.gate === 'FAILED' ? 1 : 2;
}
