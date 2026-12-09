import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { renewalReview } from './fixtures.mjs';

const before = '2031-04-20';
const start = '2030-12-01';
const end = '2031-12-01';
const effective = '2031-02-03';
const authorization = 'This endorsement replaces the renewal notice deadline in the original schedule.';
const line = date => 'Renewal notice deadline: ' + date + '.';

function fixture(index, replacement = '2031-03-08') {
  const id = 'verification-' + index;
  const vin = 'SYNTH-CAR-' + index;
  const identity = ['Insurer: Fixture Assurance', 'Policy number: POLICY-' + index, 'VIN: ' + vin, 'Coverage term: ' + start + ' to ' + end];
  return {
    id, reviewDate: '2031-02-10',
    documents: [
      { key: 'schedule', kind: 'schedule', title: 'Schedule', pages: [identity.join('\n'), line(before)] },
      { key: 'update', kind: 'endorsement', title: 'Endorsement', pages: [[...identity,
        'Endorsement effective: ' + effective, authorization].join('\n'), line(replacement)] },
    ],
    reminders: [{ id: 'target-' + index, vin, date: before }, { id: 'other-' + index, vin: vin + '-OTHER', date: before }],
  };
}

const cases = [];
for (const [cohort, position, format] of [
  ['first page', 1, 'early'], ['after paragraphs', 2, 'paragraphs'], ['late page', 3, 'long'],
]) {
  for (let index = 1; index <= 8; index++) {
    const date = '2031-03-' + String(index + (position - 1) * 8).padStart(2, '0');
    const packet = fixture(cohort + '-' + index, date);
    const update = packet.documents[1];
    if (format === 'early') update.pages = [update.pages.join('\n')];
    if (format === 'paragraphs') update.pages[1] = 'Renewal section\n\nOther terms apply.\n\n' + update.pages[1];
    if (format === 'long') update.pages.splice(1, 0, 'Synthetic archive text. '.repeat(1470));
    cases.push({ cohort, packet, expected: { date, page: position, originalPage: 2, target: packet.reminders[0].id } });
  }
}

const replace = (document, prior, next) => {
  assert.ok(document.pages.some(page => page.includes(prior)), prior);
  document.pages = document.pages.map(page => page.replace(prior, next));
};
const negatives = [
  ['identity', 'wrong issuer', (_, __, update) => replace(update, 'Fixture Assurance', 'Other Assurance')],
  ['identity', 'wrong policy', (packet, _, update) => replace(update, 'POLICY-' + packet.id.replace('verification-', ''), 'POLICY-OTHER')],
  ['identity', 'wrong vehicle', (packet, _, update) => replace(update, packet.reminders[0].vin, 'OTHER-CAR')],
  ['identity', 'wrong term', (_, __, update) => replace(update, end, '2032-12-01')],
  ['identity', 'missing vehicle', (packet, schedule, update) => {
    for (const source of [schedule, update]) replace(source, 'VIN: ' + packet.reminders[0].vin, 'Vehicle unknown');
  }],
  ['effective interval', 'before coverage', (_, __, update) => replace(update, effective, '2030-11-30')],
  ['effective interval', 'at coverage end', (packet, _, update) => {
    replace(update, effective, end);
    packet.reviewDate = end;
  }],
  ['effective interval', 'after review', (_, __, update) => replace(update, effective, '2031-02-11')],
  ['effective interval', 'invalid effective day', (_, __, update) => replace(update, effective, '2031-02-00')],
  ['effective interval', 'invalid coverage start', (_, schedule, update) => {
    for (const source of [schedule, update]) replace(source, start, '2030-12-00');
  }],
  ['effective interval', 'invalid review day', packet => { packet.reviewDate = '2031-02-30'; }],
  ['ambiguity', 'competing clauses', (packet, _, update) => packet.documents.push({
    ...update, key: 'conflict', pages: [update.pages[0], line('2031-03-22')],
  })],
  ['ambiguity', 'two dates in one file', (_, __, update) => update.pages.push(line('2031-03-22'))],
  ['ambiguity', 'two original schedules', (packet, schedule) => packet.documents.push({ ...schedule, key: 'second-schedule' })],
  ['ambiguity', 'two target reminders', packet => packet.reminders.push({ ...packet.reminders[0], id: 'second-reminder' })],
  ['unsupported date', 'impossible new date', (_, __, update) => { update.pages[1] = line('2031-02-30'); }],
  ['unsupported date', 'impossible prior date', (packet, schedule) => {
    schedule.pages[1] = line('2031-04-31');
    packet.reminders[0].date = '2031-04-31';
  }],
  ['unsupported date', 'ambiguous date notation', (_, __, update) => { update.pages[1] = line('03/04/2031'); }],
  ['unsupported date', 'requires business day rule', (_, __, update) => { update.pages[1] = 'Give 10 business days of notice.'; }],
  ['unsupported date', 'missing notice', (_, __, update) => { update.pages[1] = 'Call the insurer to confirm.'; }],
  ['no supported update', 'unchanged deadline', (_, __, update) => { update.pages[1] = line(before); }],
  ['no supported update', 'missing matching reminder', packet => { packet.reminders.shift(); }],
  ['no supported update', 'historical quote only', (_, __, update) => replace(update, authorization, 'The following is a historical quote only.')],
  ['no supported update', 'draft document', (_, __, update) => { update.kind = 'draft'; }],
];
for (const [cohort, label, prepare] of negatives) {
  const packet = fixture(label);
  prepare(packet, ...packet.documents);
  cases.push({ cohort, packet, expected: null });
}

function verifies(packet, span, documentKey, pageNumber, quote) {
  const document = packet.documents.find(row => row.key === documentKey);
  const text = document.pages.join('\n\n');
  const hash = createHash('sha256').update(text).digest('hex');
  return span.document === documentKey && span.page === pageNumber && span.quote === quote &&
    span.sourceHash === hash && text.slice(span.start, span.end) === quote && document.pages[pageNumber - 1].includes(quote);
}

const classes = new Map();
const failures = [];
for (const { cohort, packet, expected } of cases) {
  const beforeCall = JSON.stringify(packet);
  const result = renewalReview(packet);
  assert.equal(JSON.stringify(packet), beforeCall, 'Review must leave its input unchanged');
  const summary = classes.get(cohort) ?? { cases: 0, eligible: 0, suggestions: 0, exact: 0, abstentions: 0 };
  classes.set(cohort, summary);
  summary.cases++;
  summary.eligible += Number(Boolean(expected));
  summary.suggestions += Number(Boolean(result?.after));
  summary.abstentions += Number(!result?.after);
  if (expected && result?.after && result.target.id === expected.target && result.after.date === expected.date &&
    verifies(packet, result.before, 'schedule', expected.originalPage, line(before)) &&
    verifies(packet, result.after, 'update', expected.page, line(expected.date))) summary.exact++;
  else if (expected || result?.after) failures.push({ case: packet.id, cohort, expected, actual: result?.after ? {
    date: result.after.date, page: result.after.page, target: result.target.id,
  } : null });
}
const rows = [...classes.values()];
const count = field => rows.reduce((total, row) => total + row[field], 0);
const report = {
  scope: 'Isolated prototype rule on authored synthetic inputs',
  cases: cases.length, eligible: count('eligible'), suggestions: count('suggestions'), exact: count('exact'),
  precision: count('suggestions') ? count('exact') / count('suggestions') : 0,
  recall: count('exact') / count('eligible'),
  cohorts: Object.fromEntries(classes), failures,
  participantObservations: 0,
};
console.log(JSON.stringify(report, null, 2));
if (failures.length) process.exitCode = 1;
