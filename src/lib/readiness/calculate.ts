import { expiryDateTerms, recordedDate } from '@/lib/documents/recorded-terms';
import type { GraphItem } from '@/lib/life-graph/contracts';
import type { PreparationTask, ReadinessPlan } from './contracts';

const templates = {
  TRAVEL: {
    gather: 'Link travel documents', review: 'Review linked travel documents',
    arrangement: 'Confirm the itinerary and check current destination and carrier guidance',
  },
  MOVE: {
    gather: 'Link housing and move documents', review: 'Review dates and handover details in your records',
    arrangement: 'Confirm moving, handover and service arrangements',
  },
  PURCHASE: {
    gather: 'Link purchase documents', review: 'Review quotes, warranties and payment details',
    arrangement: 'Confirm delivery, payment and return arrangements',
  },
  VEHICLE: {
    gather: 'Link vehicle documents', review: 'Review recorded expiry and renewal dates',
    arrangement: 'Confirm service and renewal arrangements',
  },
  CLAIM: {
    gather: 'Link claim documents', review: 'Review policy terms, receipts and supporting evidence',
    arrangement: 'Confirm submission arrangements with the provider',
  },
  CUSTOM: {
    gather: 'Link relevant documents', review: 'Review the information needed for this event',
    arrangement: 'Confirm final arrangements',
  },
} as const;

export type ReadinessSource = {
  record: GraphItem;
  documentText?: string;
  reminder?: { dueDate: string; status: string };
  subscription?: { paymentDate: string; status: string };
  expense?: { dueDate: string; status: string; amount: number; currency: string };
};

function earlierDate(targetDate: string, days: number) {
  const date = new Date(targetDate);
  date.setUTCDate(date.getUTCDate() - days);
  return date.getUTCFullYear() > 0 ? date.toISOString().slice(0, 10) : targetDate;
}

function documentTask(record: GraphItem, text: string, targetDate: string): PreparationTask | null {
  const expiry = recordedDate(text, expiryDateTerms + '|date of expiry|valid through');
  if (!expiry) {
    if (!record.policy && !/\b(passport|permit|visa|licen[cs]e|policy|expiry|expires|valid until)\b/i.test(record.label + '\n' + text)) return null;
    return {
      id: 'document:' + record.id, title: 'Check expiry for ' + record.label, state: 'review', date: null,
      basis: 'Suggested preparation', detail: 'A single readable expiry date was unavailable. Open the source to check the date.',
      evidence: { record, excerpt: 'Linked vault document' },
    };
  }
  const state = expiry.value < targetDate ? 'blocked' : expiry.value === targetDate ? 'review' : 'done';
  return {
    id: 'document:' + record.id, title: 'Check expiry for ' + record.label, state, date: expiry.value,
    dateLabel: 'Recorded expiry', basis: 'Recorded information',
    detail: state === 'blocked' ? 'The recorded expiry is before the target date.' : state === 'review'
      ? 'The recorded expiry falls on the target date. Confirm the timing before relying on this document.'
      : 'The recorded expiry falls after the target date.',
    evidence: { record, excerpt: expiry.excerpt },
  };
}

export function calculateReadiness(plan: ReadinessPlan, targetDate: string, sources: ReadinessSource[]) {
  const template = templates[plan.kind];
  const documents = sources.filter(source => source.record.kind === 'DOCUMENT');
  const reviewDone = documents.length > 0 && plan.completed.includes('review');
  const suggested = 'Suggested preparation' as const;
  const tasks: PreparationTask[] = [
    {
      id: 'sources', title: template.gather, basis: suggested, state: documents.length ? 'done' : 'open',
      date: earlierDate(targetDate, 21), dateLabel: 'Suggested date',
      detail: documents.length ? `${documents.length} ${documents.length === 1 ? 'document is' : 'documents are'} linked to the event.` :
        'No vault documents are linked. Add any relevant records to use in your plan.',
    },
    {
      id: 'review', title: template.review, basis: suggested, state: !documents.length ? 'blocked' : reviewDone ? 'done' : 'open',
      date: earlierDate(targetDate, 14), dateLabel: 'Suggested date', dependsOn: template.gather, toggle: 'review',
      detail: 'Check the available documents and record that you reviewed them.',
    },
    {
      id: 'arrangements', title: template.arrangement, basis: suggested,
      state: !reviewDone ? 'blocked' : plan.completed.includes('arrangements') ? 'done' : 'open',
      date: earlierDate(targetDate, 7), dateLabel: 'Suggested date', dependsOn: template.review, toggle: 'arrangements',
      detail: 'Track this planning step after checking the linked records.',
    },
  ];
  const costs = new Map<string, { currency: string; paid: number; outstanding: number }>();
  for (const { record, documentText, reminder, subscription, expense } of sources) {
    if (record.kind === 'DOCUMENT') {
      const task = documentTask(record, documentText ?? '', targetDate);
      if (task) tasks.push(task);
    }
    if (reminder && reminder.status !== 'DISMISSED') {
      const state = reminder.status === 'COMPLETED' ? 'done' : reminder.dueDate > targetDate ? 'review' : 'open';
      tasks.push({
        id: 'reminder:' + record.id, title: record.label, basis: 'Recorded information', state,
        date: reminder.dueDate, dateLabel: 'Reminder due',
        detail: state === 'done' ? 'Completed in Reminders.' : state === 'review'
          ? 'This reminder is scheduled after the target date. Check whether it needs to happen sooner.'
          : 'Open the reminder to review and complete this commitment.',
        evidence: { record, excerpt: 'Recorded reminder due ' + reminder.dueDate },
      });
    }
    if (subscription && ['ACTIVE', 'TRIAL'].includes(subscription.status)) {
      tasks.push({
        id: 'subscription:' + record.id, title: 'Review payment for ' + record.label, basis: 'Recorded information',
        state: 'review', date: subscription.paymentDate, dateLabel: 'Recorded payment date',
        detail: subscription.paymentDate <= targetDate ? 'The next recorded payment is due by the target date.' :
          'The next recorded payment falls after the target date.',
        evidence: { record, excerpt: 'Subscription payment date ' + subscription.paymentDate },
      });
    }
    if (expense && expense.status !== 'CANCELLED') {
      const paid = expense.status === 'PAID';
      if (!paid) tasks.push({
        id: 'expense:' + record.id, title: 'Review expense for ' + record.label, basis: 'Recorded information', state: 'open',
        date: expense.dueDate, dateLabel: 'Recorded due date', detail: 'The linked expense has an outstanding balance.',
        evidence: { record, excerpt: `${expense.amount} ${expense.currency} due ${expense.dueDate}` },
      });
      if (paid || expense.dueDate <= targetDate) {
        const totals = costs.get(expense.currency) ?? { currency: expense.currency, paid: 0, outstanding: 0 };
        if (paid) totals.paid += expense.amount;
        else totals.outstanding += expense.amount;
        costs.set(expense.currency, totals);
      }
    }
  }
  tasks.sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || a.id.localeCompare(b.id));
  return {
    tasks,
    priority: tasks.filter(task => task.state === 'blocked' && task.basis === 'Recorded information').map(task => task.id),
    completed: tasks.filter(task => task.state === 'done').length,
    cost: [...costs.values()].sort((a, b) => a.currency.localeCompare(b.currency)),
  };
}
