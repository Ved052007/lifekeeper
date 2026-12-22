import { createHash } from 'node:crypto';
import type { BillingFrequency } from '@/lib/records/schemas';
import { currencyTotals, formatRecordCurrency } from '@/lib/records/spending';
import { expiryDateTerms, recordedDate as datedField, recordedField as field } from '@/lib/documents/recorded-terms';
import type { Evidence, Finding } from './contracts';
import { policyTerms, samePolicy } from '@/lib/documents/policy-terms';

const day = 86_400_000;
const isoDay = (date: Date) => date.toISOString().slice(0, 10);
const dayIndex = (date: string) => Date.parse(date) / day;
const normalized = (value: string) => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
const byId = <T extends { id: string }>(items: T[]) => new Map(items.map(item => [item.id, item]));

type Bill = { id: string; userId: string; provider: string; amount: number; currency: string; dueDate: Date;
  billingFrequency: BillingFrequency; paidAt: Date | null; paymentStatus: string };
type Warranty = { id: string; product: string; expirationDate: Date | null; hasReceipt: boolean };
type Subscription = { id: string; name: string; documentIds: string[] };
type Reminder = { id: string; title: string; dueDate: Date; documentId: string | null; subjectId: string | null };
type SourceDocument = { id: string; name: string; text: string; policy: boolean; assetIds: string[] };
type Event = { id: string; label: string; documentIds: string[]; reminderIds: string[] };
export type ScanInput = {
  bills: Bill[]; warranties: Warranty[]; subscriptions: Subscription[]; reminders: Reminder[];
  documents: SourceDocument[]; events: Event[];
};

function evidence(kind: Evidence['kind'], id: string, label: string, detail: string): Evidence {
  return { kind, id, label, detail };
}

function group<T>(items: T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const value = key(item);
    const existing = groups.get(value);
    if (existing) existing.push(item);
    else groups.set(value, [item]);
  }
  return groups.values();
}

const periods: Partial<Record<BillingFrequency, [number, number]>> = {
  WEEKLY: [5, 9], BIWEEKLY: [11, 17], MONTHLY: [25, 35], QUARTERLY: [80, 100],
  SEMI_ANNUAL: [165, 200], ANNUAL: [350, 380],
};

function billFindings(bills: Bill[], today: string) {
  const results: Finding[] = [];
  const known = bills.filter(bill => bill.paymentStatus !== 'CANCELLED' && normalized(bill.provider))
    .flatMap(bill => {
      const total = currencyTotals([bill])[0];
      return total.amount == null ? [] : [{ ...bill, currency: total.currency, amount: total.amount }];
    });
  const vendorKey = (bill: Bill) => JSON.stringify([bill.userId, normalized(bill.provider), bill.currency]);
  const priority = (bill: Bill) => formatRecordCurrency(bill.amount, bill.currency);
  for (const series of group(known, bill => JSON.stringify([vendorKey(bill), bill.billingFrequency]))) {
    const cadence = periods[series[0].billingFrequency];
    const recent = [...series].sort((a, b) => b.dueDate.getTime() - a.dueDate.getTime());
    const [current, previous] = recent;
    if (!cadence || !previous) continue;
    const currentDate = isoDay(current.dueDate);
    const previousDate = isoDay(previous.dueDate);
    const elapsed = dayIndex(currentDate) - dayIndex(previousDate);
    if (elapsed < cadence[0] || elapsed > cadence[1] || dayIndex(currentDate) < dayIndex(today) - 60 ||
      current.amount <= previous.amount || recent.slice(2).some(bill => isoDay(bill.dueDate) === previousDate)) continue;
    results.push({
      kind: 'increase', title: 'Possible recurring expense increase', date: currentDate, certainty: 'Possible match',
      explanation: 'The latest two bills from this provider have the same currency and billing interval. The newer recorded amount is higher.',
      action: 'Check that both bills are for the same account and service, then compare their line items.',
      evidence: [previous, current].map(bill => evidence('EXPENSE', bill.id, bill.provider, priority(bill) + ' due ' + isoDay(bill.dueDate))),
    });
  }
  const charges = known.flatMap(bill => bill.paymentStatus === 'PAID' && bill.paidAt && bill.amount > 0
    ? [{ bill, date: isoDay(bill.paidAt) }] : []);
  for (const matches of group(charges, ({ bill, date }) => JSON.stringify([vendorKey(bill), bill.amount, date]))) {
    const { date } = matches[0];
    if (matches.length < 2 || dayIndex(date) < dayIndex(today) - 60 || date > today) continue;
    results.push({
      kind: 'duplicate', title: 'Possible duplicate charge', date, certainty: 'Possible match',
      explanation: `${matches.length} paid records have the same provider, amount, currency and payment date.`,
      action: 'Check the payment references against your statement before treating these as duplicates.',
      evidence: matches.map(({ bill }) => evidence('EXPENSE', bill.id, bill.provider, priority(bill) + ' paid ' + date)),
    });
  }
  return results;
}

export function detectInsights(input: ScanInput, now: Date) {
  const today = isoDay(now);
  const through = (days: number) => isoDay(new Date(now.getTime() + days * day));
  const soon = (date: string, days: number) => date >= today && date <= through(days);
  const found = billFindings(input.bills, today);
  const documents = byId(input.documents);
  const reminders = byId(input.reminders);
  const expiries = new Map(input.documents.map(doc => [doc.id, datedField(doc.text, expiryDateTerms)]));

  for (const warranty of input.warranties) {
    const date = warranty.expirationDate ? isoDay(warranty.expirationDate) : undefined;
    if (date && soon(date, 30)) found.push({
      kind: 'warranty', title: 'Warranty expires soon', date, certainty: 'Recorded information',
      explanation: 'The expiry recorded for this item is within 30 days.',
      action: 'Check the terms and ask about any open repair before the expiry date.',
      evidence: [evidence('WARRANTY', warranty.id, warranty.product, 'Recorded expiry ' + date)],
    });
    if (!warranty.hasReceipt && (!date || date >= today)) found.push({
      kind: 'attachment', title: 'Warranty has no linked receipt', date, certainty: 'Recorded information',
      explanation: 'There is no active receipt linked to this warranty in the vault.',
      action: 'Find the proof of purchase and attach it to this warranty.',
      evidence: [evidence('WARRANTY', warranty.id, warranty.product, 'Receipt link missing')],
    });
  }
  for (const subscription of input.subscriptions) {
    const deadlines = new Map<string, Evidence[]>();
    for (const id of subscription.documentIds) {
      const doc = documents.get(id);
      if (!doc) continue;
      const deadline = datedField(doc.text, 'cancellation deadline|cancel by|last day to cancel|non[- ]renewal deadline');
      if (!deadline || !soon(deadline.value, 30)) continue;
      const sources = deadlines.get(deadline.value) ?? [];
      sources.push(evidence('DOCUMENT', doc.id, doc.name, deadline.excerpt));
      deadlines.set(deadline.value, sources);
    }
    for (const [date, sources] of deadlines) found.push({
      kind: 'cancellation', title: 'Subscription cancellation window', date, certainty: 'Recorded information',
      explanation: 'A document linked to this subscription states a cancellation deadline within 30 days.',
      action: 'Confirm the current terms and decide whether to cancel before the recorded deadline.',
      evidence: [evidence('SUBSCRIPTION', subscription.id, subscription.name, 'Linked subscription'), ...sources],
    });
  }
  for (const reminder of input.reminders) {
    const date = isoDay(reminder.dueDate);
    if (date < today) found.push({
      kind: 'obligation', title: 'Overdue obligation', date, certainty: 'Recorded information',
      explanation: 'The recorded due date passed and the reminder is still open.',
      action: 'Complete, reschedule or dismiss the reminder after checking its status.',
      evidence: [evidence('REMINDER', reminder.id, reminder.title, 'Open reminder due ' + date)],
    });
    const doc = reminder.documentId ? documents.get(reminder.documentId) : undefined;
    const expiry = doc && expiries.get(doc.id);
    if (doc && expiry && expiry.value !== date && /\b(expir(?:es|ation|y)|valid until)\b/i.test(reminder.title)) {
      found.push({
        kind: 'conflict', title: 'Expiry dates disagree', date: expiry.value, certainty: 'Possible match',
        explanation: 'An expiry reminder attached to this document shows a different date from the explicit expiry in the text.',
        action: 'Check whether the reminder is intended to use the expiry date, then correct the appropriate record.',
        evidence: [evidence('DOCUMENT', doc.id, doc.name, expiry.excerpt), evidence('REMINDER', reminder.id, reminder.title, 'Reminder due ' + date)],
      });
    }
  }
  const upcoming = input.reminders.filter(reminder => soon(isoDay(reminder.dueDate), 30))
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime() || a.id.localeCompare(b.id));
  for (let index = 0; index < upcoming.length;) {
    const date = isoDay(upcoming[index].dueDate);
    let end = index;
    const distinct = new Map<string, Reminder>();
    while (upcoming[end] && dayIndex(isoDay(upcoming[end].dueDate)) - dayIndex(date) <= 6) {
      const item = upcoming[end++];
      const key = item.subjectId ?? normalized(item.title) + ':' + isoDay(item.dueDate);
      if (!distinct.has(key)) distinct.set(key, item);
    }
    if (distinct.size < 3) { index++; continue; }
    found.push({
      kind: 'cluster', title: 'Several deadlines in one week', date, certainty: 'Recorded information',
      explanation: `${distinct.size} distinct open reminders fall within seven days of the first deadline.`,
      action: 'Open the reminders and decide which tasks to do first.',
      evidence: [...distinct.values()].map(item => evidence('REMINDER', item.id, item.title, 'Due ' + isoDay(item.dueDate))),
    });
    index = end;
  }
  for (const event of input.events) {
    for (const reminderId of event.reminderIds) {
      const reminder = reminders.get(reminderId);
      if (!reminder || !soon(isoDay(reminder.dueDate), 90)) continue;
      const date = isoDay(reminder.dueDate);
      for (const id of event.documentIds) {
        const document = documents.get(id);
        const expiry = expiries.get(id);
        if (!document || !expiry || expiry.value > date) continue;
        found.push({
          kind: 'event', title: 'Document expires by a linked event', date, certainty: 'Possible match',
          explanation: 'A document linked to this event expires on or before its linked reminder date.',
          action: 'Confirm the event date and check whether the document needs to be renewed.',
          evidence: [evidence('EVENT', event.id, event.label, 'Linked event'),
            evidence('DOCUMENT', document.id, document.name, expiry.excerpt), evidence('REMINDER', reminder.id, reminder.title, 'Due ' + date)],
        });
      }
    }
  }

  const benefits = input.documents.flatMap(doc => {
    // Overlap requires an asset shared by two policies. Skip unrelated text scans.
    if (!doc.policy || !doc.assetIds.length) return [];
    const stated = field(doc.text, 'benefits?|included benefit');
    if (!stated) return [];
    const expiry = expiries.get(doc.id);
    const effective = datedField(doc.text, 'effective date|coverage start');
    if ((expiry && expiry.value < today) || (effective && effective.value > today)) return [];
    const identity = policyTerms(doc.text);
    return doc.assetIds.map(asset => ({ asset, doc, stated, identity }));
  });
  for (const matches of group(benefits, item => JSON.stringify([item.asset, normalized(item.stated.value)]))) {
    const distinct = matches.sort((a, b) => (b.identity.effective?.value ?? '').localeCompare(a.identity.effective?.value ?? ''))
      .filter((match, index, all) => !all.slice(0, index).some(prior => samePolicy(match.identity, prior.identity)));
    if (distinct.length < 2) continue;
    found.push({
      kind: 'overlap', title: 'Possible overlapping policy benefits', certainty: 'Possible match',
      explanation: 'Multiple policies linked to the same asset explicitly list the same benefit.',
      action: 'Compare the active coverage, exclusions and limits before changing either policy.',
      evidence: distinct.map(({ doc, stated }) => evidence('DOCUMENT', doc.id, doc.name, stated.excerpt)),
    });
  }

  const unique = new Map(found.map(finding => {
    const refs = finding.evidence.map(({ kind, id, detail }) => JSON.stringify([kind, id, detail])).sort();
    const id = createHash('sha256').update(JSON.stringify([finding.kind, finding.date, refs])).digest('hex');
    return [id, { ...finding, id, evidence: finding.evidence.slice(0, 8) }];
  }));
  return [...unique.values()].sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || a.id.localeCompare(b.id));
}
