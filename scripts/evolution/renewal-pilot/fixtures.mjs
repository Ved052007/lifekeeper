import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const replacementStatement = 'This endorsement replaces the renewal notice deadline in the original schedule.';

function packet({ id, insurer, number, vehicle, vin, other, otherVin, starts, ends, effective, before, after, distractor }) {
  const identity = ['Insurer: ' + insurer, 'Policy number: ' + number, 'VIN: ' + vin, 'Coverage term: ' + starts + ' to ' + ends];
  const document = (key, title, kind, asset, details, deadline) => ({
    key, title, kind,
    pages: [
      [title, 'Covered vehicle: ' + asset, ...details, 'Synthetic study material.'].join('\n'),
      ['Renewal instructions', 'Renewal notice deadline: ' + deadline + '.', 'Send any renewal questions to the issuing office.'].join('\n'),
    ],
  });
  const documents = [
    document('schedule', 'Original policy schedule', 'schedule', vehicle, identity, before),
    document('endorsement', 'Renewal notice endorsement', 'endorsement', vehicle, [...identity,
      'Endorsement effective: ' + effective, replacementStatement], after),
    document('other-vehicle', 'Second vehicle endorsement', 'endorsement', other,
      [...identity.slice(0, 2), 'VIN: ' + otherVin, identity[3], 'Endorsement effective: ' + effective], distractor),
  ];
  return {
    id, vehicle, insurer, number, vin, reviewDate: effective, documents,
    reminders: [
      { id: id + '-renewal', title: vehicle + ' — renewal notice', vin, date: before },
      { id: id + '-other', title: other + ' — renewal notice', vin: otherVin, date: distractor },
    ],
  };
}

const alder = packet({
  id: 'A', insurer: 'Alder Mutual', number: 'AM-50841', vehicle: 'Grey Cedar Hatchback', vin: 'SYNTHCEDAR013462',
  other: 'Blue Cedar Hatchback', otherVin: 'SYNTHCEDAR013497', starts: '2030-08-01', ends: '2031-08-01',
  effective: '2031-01-17', before: '2031-03-12', after: '2031-03-05', distractor: '2031-03-09',
});
const birch = packet({
  id: 'B', insurer: 'Birch Assurance', number: 'BA-29760', vehicle: 'Silver Aspen Estate', vin: 'SYNTHASPEN024856',
  other: 'White Aspen Estate', otherVin: 'SYNTHASPEN024893', starts: '2030-10-01', ends: '2031-10-01',
  effective: '2031-02-03', before: '2031-04-18', after: '2031-04-08', distractor: '2031-04-15',
});

const conflict = {
  ...alder,
  id: 'C',
  reminders: alder.reminders.map(reminder => ({ ...reminder, id: reminder.id.replace(/^A-/, 'C-') })),
  documents: [...alder.documents, {
    ...alder.documents[1], key: 'amendment', title: 'Supplemental renewal endorsement',
    pages: [
      alder.documents[1].pages[0].replace('Renewal notice endorsement', 'Supplemental renewal endorsement'),
      alder.documents[1].pages[1].replace('2031-03-05', '2031-03-08'),
    ],
  }],
};

export const packets = { A: alder, B: birch, C: conflict };

export function calendar(packet) {
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lifekeeper//Synthetic Renewal Pilot//EN',
    ...packet.reminders.flatMap(reminder => [
      'BEGIN:VEVENT', 'UID:' + reminder.id + '@renewal.example.test', 'DTSTAMP:20300101T000000Z',
      'DTSTART;VALUE=DATE:' + reminder.date.replaceAll('-', ''),
      'SUMMARY:' + reminder.title, 'END:VEVENT',
    ]),
    'END:VCALENDAR', '',
  ].join('\r\n');
}

const digest = data => createHash('sha256').update(data).digest('hex');
const field = (text, label) => {
  const lines = text.split(/\r?\n/).filter(line => line.startsWith(label + ': '));
  return lines.length === 1 ? lines[0].slice(label.length + 2) : null;
};
const identity = document => ['Insurer', 'Policy number', 'VIN', 'Coverage term'].map(label => field(document.pages[0], label));

export function isStudyDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function deadline(document) {
  let passage;
  let offset = 0;
  for (const [index, page] of document.pages.entries()) {
    for (const match of page.matchAll(/^Renewal notice deadline: (\d{4}-\d{2}-\d{2})\.$/gm)) {
      if (passage || !isStudyDate(match[1])) return null;
      const start = offset + match.index;
      passage = { date: match[1], quote: match[0], page: index + 1, start, end: start + match[0].length };
    }
    offset += page.length + 2;
  }
  if (!passage) return null;
  const span = { document: document.key, title: document.title, sourceHash: digest(document.pages.join('\n\n')), ...passage };
  return { ...span, digest: digest(JSON.stringify(span)) };
}

export function renewalReview(packet) {
  const schedules = packet.documents.filter(document => document.kind === 'schedule');
  if (schedules.length !== 1) return null;
  const [previous] = schedules;
  const previousIdentity = identity(previous);
  if (previousIdentity.some(value => !value)) return null;
  const interval = previousIdentity[3].split(' to ');
  const [starts, ends] = interval;
  if (interval.length !== 2 || !isStudyDate(starts) || !isStudyDate(ends) || starts >= ends || !isStudyDate(packet.reviewDate)) return null;
  const candidates = packet.documents.filter(document => document.kind === 'endorsement' &&
    identity(document).every((value, index) => value && value === previousIdentity[index]))
    .map(document => ({ document, effective: field(document.pages[0], 'Endorsement effective') }));
  if (candidates.some(({ effective }) => !isStudyDate(effective))) return null;
  const matches = candidates.filter(({ effective }) => effective >= starts && effective < ends && effective <= packet.reviewDate);
  const before = deadline(previous);
  const targets = packet.reminders.filter(reminder => reminder.vin === previousIdentity[2] && reminder.date === before?.date);
  const alternatives = matches.map(({ document }) => document.pages[0].split(/\r?\n/).includes(replacementStatement) ? deadline(document) : null);
  if (!before || !alternatives.length || alternatives.some(span => !span) || targets.length !== 1) return null;
  const after = alternatives.length === 1 && alternatives[0].date !== before.date ? alternatives[0] : null;
  const [target] = targets;
  return {
    id: digest(JSON.stringify([packet.id, before.digest, alternatives.map(span => span.digest), target.id, 'pilot-explicit-date-v2'])),
    before, after, alternatives, target,
  };
}

assert.ok(renewalReview(alder)?.after);
assert.ok(renewalReview(birch)?.after);
assert.equal(renewalReview(conflict)?.after, null);
