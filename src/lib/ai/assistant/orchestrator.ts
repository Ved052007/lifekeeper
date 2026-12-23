import { deadlineLabel } from '@/lib/reminders/calendar';
/**
 * Lifekeeper AI Life Assistant - Grounded Orchestration Engine
 *
 * Coordinates authenticated user context, database records, document retrieval,
 * optional semantic search, extractive answers, and source citations.
 */

import type {
  Citation,
  DocumentCitation,
  RecordCitation,
  ToolActivity,
  PendingConfirmation,
} from './types';
import {
  checkForbiddenOperation,
  discoverDocumentReminderCandidates,
  executeSearchDocuments,
  executeVaultCatalog,
  executeSearchRecords,
  executeGetUpcomingReminders,
  nextWeekBills,
  executeCalculateSubscriptionSpending,
  resolveRequestedFolderScope,
  type AssistantSecurityContext,
  type DiscoveredReminderCandidate,
} from './tools';
import { invoiceSum } from './invoice-sum';
import { selectEvidence, type PassageSelection } from './passage-selection';
import { formatRecordCurrency, formatTotals } from '@/lib/records/spending';
import { reminderDate } from './reminder-date';
import { prepareAssistantWrite } from './write-intents';
import { canWriteRecords } from '@/lib/security/access-policy';

export interface AssistantOrchestratorInput {
  signal?: AbortSignal;
  documentId?: string;
  timeZone?: string | null;
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;
  context: AssistantSecurityContext;
}

export interface AssistantOrchestratorResult {
  reply: string;
  citations: Citation[];
  linkedRecords: RecordCitation[];
  toolActivities: ToolActivity[];
  pendingConfirmation?: PendingConfirmation;
  modelUsed: string;
  usage?: { inputTokens?: number; outputTokens?: number };
}

export class LifeAssistantOrchestrator {
  /**
   * Main entrypoint for processing user messages.
   */
  public static async process(
    input: AssistantOrchestratorInput
  ): Promise<AssistantOrchestratorResult> {
    input.signal?.throwIfAborted();
    const { messages } = input;
    const context = { ...input.context, timeZone: input.context.timeZone ?? input.timeZone };
    const lastUserMessage = [...messages].reverse().find(m => m.role === 'user')?.content || '';
    const qLower = lastUserMessage.toLowerCase();

    const toolActivities: ToolActivity[] = [];
    const citations: Citation[] = [];
    const linkedRecords: RecordCitation[] = [];
    let pendingConfirmation: PendingConfirmation | undefined;

    // 1. Guardrail check for forbidden operations
    const forbidden = checkForbiddenOperation(lastUserMessage);
    if (forbidden.isForbidden) {
      toolActivities.push({
        id: `act_${Date.now()}`,
        toolName: 'security_guardrail',
        label: 'Security Guardrail Active',
        status: 'completed',
        summary: 'Enforced safety policy for protected operation',
        timestamp: new Date().toISOString(),
      });

      return {
        reply: `🛡️ **Safety Guardrail**: ${forbidden.reason}\n\nTo protect your personal and financial security, Lifekeeper never performs irreversible actions (such as deleting vault records, cancelling active provider subscriptions, or initiating financial payments) automatically. Please use the dedicated controls in your dashboard.`,
        citations: [],
        linkedRecords: [],
        toolActivities,
        modelUsed: 'lifekeeper-security-guard',
      };
    }

    // 2. Identify Intent & Retrieve Grounded Context
    const failed = (toolName: string, label: string) => {
      toolActivities.push({ id: toolName + '_' + Date.now(), toolName, label, status: 'failed',
        timestamp: new Date().toISOString() });
    };
    let gatheredRecordContext = '';
    let gatheredSpendingContext = '';
    let gatheredRemindersContext = '';

    // Resolve scope before reading any workspace-wide records or inferring a follow-up.
    const signal = input.signal;
    const previous = messages.filter(m => m.role === 'user').at(-2)?.content;
    const followUp = previous && /^(?:and |what about |how about |when does it |what is its )/i.test(lastUserMessage);
    let folderScope;
    let question: string;
    try {
      folderScope = await resolveRequestedFolderScope(lastUserMessage, context);
      question = folderScope.searchQuery;
      if (followUp && previous) {
        const prior = await resolveRequestedFolderScope(previous, context);
        if (!folderScope.isScoped) folderScope = prior;
        question = (question + ' ' + prior.searchQuery.slice(0, 300)).trim().slice(0, 10000);
      }
    } catch {
      signal?.throwIfAborted();
      return { reply: 'I could not resolve that folder. Check its exact name and try again.',
        citations: [], linkedRecords: [], toolActivities, modelUsed: 'folder-clarification' };
    }
    const scoped = Boolean(input.documentId) || folderScope.isScoped;
    signal?.throwIfAborted();

    if (!scoped && /^(?:(?:what|which|list|show|find)(?: me)? )?(?:my |all )?bills? (?:are |is )?due next week[?.!]*$/i.test(lastUserMessage.trim())) {
      const today = reminderDate('today', context.timeZone);
      const modelUsed = 'lifekeeper-grounded-engine';
      if (!today) return { reply: 'Set a time zone in your profile so I can determine next week.',
        citations, linkedRecords, toolActivities, modelUsed };
      try {
        const bills = await nextWeekBills(context, today);
        signal?.throwIfAborted();
        return { ...bills, linkedRecords: bills.citations, toolActivities, modelUsed };
      } catch {
        signal?.throwIfAborted();
        failed('search_records', 'Bill lookup unavailable');
        return { reply: 'I could not check your bills. Please retry.', citations, linkedRecords, toolActivities, modelUsed };
      }
    }

    // Run independent read-only lookups concurrently so remote database latency does not stack.
    const wantsSpending = !scoped && (
      qLower.includes('subscription') ||
      qLower.includes('spend') ||
      /\b(?:monthly|annual) (?:spend|costs?|expenses?)\b/.test(qLower) ||
      qLower.includes('duplicate') ||
      qLower.includes('recurring')
    );
    const wantsReminders = !scoped && (
      qLower.includes('bill') ||
      qLower.includes('due') ||
      qLower.includes('remind') ||
      qLower.includes('upcoming') ||
      qLower.includes('next week') ||
      qLower.includes('deadline') ||
      qLower.includes('overdue')
    );
    const wantsDeadlineDiscovery = /\b(reminders?|dues?|deadlines?|expir(?:e|es|ing|ation)|renew(?:al|s)?)\b/i.test(qLower) &&
      !/\b(completed|dismissed|snoozed)\b/.test(qLower);
    const subscriptionQuery = /\b(subscriptions?|recurring)\b/.test(qLower);
    const wantsInventory = /\b(how many|count|list|all)\b/.test(qLower) &&
      /\b(documents?|files?|vault|folder|uploaded)\b/.test(qLower);
    const needsCatalog = wantsInventory || subscriptionQuery || wantsDeadlineDiscovery;
    const reminderStatus = /\bdismissed\b/.test(qLower) ? 'DISMISSED' : /\bsnoozed\b/.test(qLower) ? 'SNOOZED' : /\bcompleted\b/.test(qLower) ? 'COMPLETED'
      : /\boverdue\b/.test(qLower) && !qLower.includes('upcoming') ? 'OVERDUE'
      : qLower.includes('upcoming') && !qLower.includes('overdue') ? 'UPCOMING' : 'all';

    signal?.throwIfAborted();
    const [spendingOutcome, remindersOutcome, recordsOutcome, lookup, inventory] = await Promise.allSettled([
      wantsSpending ? executeCalculateSubscriptionSpending({}, context) : undefined,
      wantsReminders ? executeGetUpcomingReminders({ daysAhead: 30, status: reminderStatus }, context) : undefined,
      !scoped ? executeSearchRecords({ type: 'all', query: lastUserMessage, limit: 10 }, context) : undefined,
      question.trim()
        ? executeSearchDocuments({ query: question, limit: 8, folderId: folderScope.folderId, signal, documentId: input.documentId }, context)
        : { citations: [], notices: [] },
      needsCatalog ? executeVaultCatalog(context, undefined, folderScope.folderId, input.documentId ? 'selected document' : folderScope.scopeLabel, signal, input.documentId) : undefined,
    ]);
    signal?.throwIfAborted();

    // A. Subscriptions & Spending
    if (wantsSpending) {
      const actId = `act_${Date.now()}_spend`;
      if (spendingOutcome.status === 'fulfilled' && spendingOutcome.value) {
        const spending = spendingOutcome.value;
        toolActivities.push({
          id: actId,
          toolName: 'calculate_subscription_spending',
          label: 'Calculated subscription totals & duplicate check',
          status: 'completed',
          summary: `Monthly total: ${formatTotals(spending.monthly)} (${spending.activeCount} active plans)`,
          timestamp: new Date().toISOString(),
        });

        gatheredSpendingContext = `\n--- ACTIVE SUBSCRIPTIONS & SPENDING SUMMARY ---
Estimated recurring commitment only. Excludes trials, future starts and one-time plans. Never add currencies. Next payment dates are recorded dates, not proof of payment.
Monthly: ${formatTotals(spending.monthly)}
Annual: ${formatTotals(spending.annual)}
Active Subscriptions Count: ${spending.activeCount}

Breakdown:
${spending.limited ? 'Totals include every active recurring plan. Showing up to 100 plans and 25 possible overlaps. Name checks cover the first 100 plans.\n' : ''}${spending.breakdown
  .map(
    b =>
      `- ${b.name} (${b.provider}): ${formatRecordCurrency(b.price, b.currency)} / ${b.billingFrequency.toLowerCase()} (Monthly equiv: ${formatRecordCurrency(b.monthlyEquivalent, b.currency)}) Next payment: ${b.nextPaymentDate?.toISOString().slice(0, 10) ?? "unknown"} [Record ID: ${b.id}]`
  )
  .join('\n')}

${
  spending.duplicateWarnings.length > 0
    ? `Potential Duplicate Warnings:\n${spending.duplicateWarnings
        .map(w => `⚠️ Warning for ${w.provider}: ${w.reason} (Total monthly cost: ${formatTotals(w.monthly)})`)
        .join('\n')}`
    : 'No duplicate subscriptions detected among the plans checked.'
}\n`;

        spending.citations.forEach(c => {
          citations.push(c);
          linkedRecords.push(c);
        });
      } else {
        failed('calculate_subscription_spending', 'Subscription totals unavailable');
      }
    }

    // B. Reminders & Upcoming Due Dates
    if (wantsReminders) {
      const actId = `act_${Date.now()}_rem`;
      if (remindersOutcome.status === 'fulfilled' && remindersOutcome.value) {
        const reminders = remindersOutcome.value;
        toolActivities.push({
          id: actId,
          toolName: 'get_upcoming_reminders',
          label: 'Retrieved timeline and reminders',
          status: 'completed',
          summary: reminders.summary,
          timestamp: new Date().toISOString(),
        });

        gatheredRemindersContext = `\n--- REMINDER TIMELINE ITEMS ---
${reminders.summary}
Items:
${reminders.reminders
  .map(
    r =>
      `- [${r.status}${r.isOverdue ? ' - OVERDUE' : ''}] "${r.title}" due on ${deadlineLabel(new Date(r.dueDate), context.timeZone).toISOString().slice(0, 10)} (${r.category} category, ${r.priority} priority) [ID: ${r.id}]`
  )
  .join('\n')}\n`;

        reminders.citations.forEach(c => {
          if (!citations.some(x => x.type === 'record' && x.recordId === c.recordId)) {
            citations.push(c);
            linkedRecords.push(c);
          }
        });
      } else {
        gatheredRemindersContext = 'Reminder lookup unavailable. The schedule could not be verified.';
        toolActivities.push({ id: actId, toolName: 'get_upcoming_reminders', label: 'Reminder lookup unavailable',
          status: 'failed', summary: gatheredRemindersContext, timestamp: new Date().toISOString() });
      }
    }

    // C. Personal Records (Warranties, Assets, Bills, Subscriptions)
    if (!scoped) {
      const recActId = `act_${Date.now()}_rec`;
      if (recordsOutcome.status === 'fulfilled' && recordsOutcome.value) {
        const recordsResult = recordsOutcome.value;
        if (recordsResult.records.length > 0) {
          toolActivities.push({
            id: recActId,
            toolName: 'search_records',
            label: 'Searched personal records database',
            status: 'completed',
            summary: `Found ${recordsResult.records.length} matching personal record(s)`,
            timestamp: new Date().toISOString(),
          });

          gatheredRecordContext = `\n--- RELEVANT PERSONAL RECORDS FOUND ---
${recordsResult.records
  .map(
    r =>
      `• [${r.type.toUpperCase()}] "${r.title}" - ${r.subtitle}
  URL: ${r.url}`
  )
  .join('\n\n')}\n`;

          recordsResult.citations.forEach(c => {
            if (!citations.some(x => x.type === 'record' && x.recordId === c.recordId)) {
              citations.push(c);
              linkedRecords.push(c);
            }
          });
        }
      } else {
        failed('search_records', 'Personal records unavailable');
      }
    }

    const notices: string[] = [];
    let documents: DocumentCitation[] = [];
    let modelUsed = 'lifekeeper-grounded-engine';
    let usage: AssistantOrchestratorResult['usage'];
    if (lookup.status === 'fulfilled') {
      notices.push(...lookup.value.notices);
      documents = lookup.value.citations;
      toolActivities.push({ id: 'search_' + Date.now(), toolName: 'search_documents',
        label: 'Checked vault passages', status: 'completed', timestamp: new Date().toISOString(),
        summary: 'Verified ' + documents.length + ' source passages.' });
    } else {
      failed('search_documents', 'Document search unavailable');
    }
    const catalog = inventory.status === 'fulfilled' ? inventory.value : undefined;
    if (inventory.status === 'rejected') failed('vault_catalog', 'Document inventory unavailable');
    let discoveredCandidates: DiscoveredReminderCandidate[] = [];
    let skippedDuplicateCount = 0;
    if (catalog) {
      const reviewed = catalog.items.length;
      if (reviewed !== catalog.totalDocuments) notices.push(
        'Partial results. Reviewed ' + reviewed + ' of ' + catalog.totalDocuments + ' active documents. Narrow the search to a folder.');
      const partial = catalog.items.filter(item => item.processingStatus === 'PARTIAL').length;
      if (partial) notices.push('Partial extraction in ' + partial + ' reviewed document(s). Some evidence may be missing.');
      if (catalog.pendingCount || catalog.failedCount) notices.push(
        'Of the documents reviewed, ' + catalog.pendingCount + ' are pending and ' + catalog.failedCount + ' lack usable text.');
      if (wantsDeadlineDiscovery) {
        try {
          signal?.throwIfAborted();
          const discovery = await discoverDocumentReminderCandidates(catalog, context, lastUserMessage);
          discoveredCandidates = discovery.candidates;
          skippedDuplicateCount = discovery.skippedExistingCount;
        } catch {
          failed('discover_deadlines', 'Document deadline lookup unavailable');
        }
      }
    }
    signal?.throwIfAborted();

    // E. Handle Explicit Create/Update Requests that Require Confirmation
    const isAskOnlyQuestion =
      /^\s*(how|what|why|can|could|would|do|does|is|are)\b/i.test(qLower) &&
      !/\b(add|create|set|save|schedule)\b.*\breminders?\b/i.test(qLower);
    const wantsReminderWrite =
      canWriteRecords(context.role) &&
      !isAskOnlyQuestion &&
      /\b(remind me|set\s+(?:a\s+)?reminder|create\s+(?:a\s+|all\s+)?reminders?|add\s+(?:[a-z0-9\s]+?\s+)?(?:to\s+)?reminders?|save\s+(?:[a-z0-9\s]+?\s+)?to\s+reminders?|schedule\s+reminders?)\b/i.test(qLower);

    if (wantsReminderWrite) {
      signal?.throwIfAborted();
      const targetsDocuments =
        Boolean(input.documentId) || folderScope.isScoped ||
        /\b(vault|documents?|files?|bills?|dues|uploaded|scanned|random)\b/i.test(qLower);

      const requestedDate = reminderDate(lastUserMessage, context.timeZone);
      // An explicit personal request must not pick an unrelated date from the vault.
      const personal = !targetsDocuments || Boolean(requestedDate) || /\bremind me (?:to|on|in)\b/i.test(lastUserMessage);
      if (personal) {
        if (!requestedDate) return {
          reply: 'What date should I use? Please repeat the reminder with a date in YYYY-MM-DD format. For a precise time, include a timestamp with the UTC offset.',
          citations: [], linkedRecords: [], toolActivities, modelUsed: 'reminder-date-clarification',
        };
        const title = lastUserMessage.replace(/^.*?(?:remind me to|set (?:a )?reminder for|create (?:a )?reminder:?)\s+/i, '').trim();
        pendingConfirmation = await prepareAssistantWrite(context, 'create_reminder', {
          title: title.slice(0, 200) || 'Personal reminder', dueDate: requestedDate, category: 'PERSONAL', priority: 'MEDIUM',
        });
        toolActivities.push({
          id: pendingConfirmation.id, toolName: 'create_reminder', label: 'Awaiting user confirmation',
          status: 'requires_confirmation', summary: pendingConfirmation.title, timestamp: pendingConfirmation.createdAt,
        });
      } else if (discoveredCandidates.length === 1) {
        const only = discoveredCandidates[0];
        pendingConfirmation = await prepareAssistantWrite(context, 'create_reminder', {
          title: only.title,
          dueDate: only.dueDate,
          category: only.category,
          priority: only.priority,
          documentId: only.documentId,
          notes: only.notes,
          deadlineKind: only.kind,
        });
        toolActivities.push({
          id: pendingConfirmation.id,
          toolName: 'create_reminder',
          label: 'Awaiting user confirmation',
          status: 'requires_confirmation',
          summary: pendingConfirmation.title,
          timestamp: pendingConfirmation.createdAt,
        });
      } else if (discoveredCandidates.length > 1) {
        pendingConfirmation = await prepareAssistantWrite(context, 'create_reminders_batch', {
          reminders: discoveredCandidates.slice(0, 25).map(c => ({
            title: c.title,
            dueDate: c.dueDate,
            category: c.category,
            priority: c.priority,
            documentId: c.documentId,
            notes: c.notes,
            deadlineKind: c.kind,
          })),
        });
        toolActivities.push({
          id: pendingConfirmation.id,
          toolName: 'create_reminders_batch',
          label: 'Awaiting user confirmation',
          status: 'requires_confirmation',
          summary: pendingConfirmation.title,
          timestamp: pendingConfirmation.createdAt,
        });
      }
    }

    const parts: string[] = [];
    if (gatheredSpendingContext) parts.push(gatheredSpendingContext.trim());
    if (gatheredRemindersContext) parts.push(gatheredRemindersContext.trim());
    if (gatheredRecordContext) parts.push(gatheredRecordContext.trim());

    const addSource = (id: string, name: string) => {
      if (!citations.some(c => c.type === 'document' && c.documentId === id)) citations.push({
        type: 'document', documentId: id, documentName: name, url: '/documents/' + encodeURIComponent(id),
      });
    };
    if (catalog && (wantsInventory || subscriptionQuery)) {
      const items = subscriptionQuery ? catalog.items.filter(item => item.isSubscriptionCandidate) : catalog.items;
      const shown = items.slice(0, 25);
      const header = subscriptionQuery
        ? 'Possible subscription documents among those reviewed: ' + items.length
        : 'Active documents in ' + catalog.scopeLabel + ': ' + catalog.totalDocuments;
      parts.push([header, ...shown.map(item => '- ' + item.name + ' (' + item.processingStatus + ')')].join('\n'));
      if (shown.length < items.length) notices.push('Showing the first 25 matches.');
      for (const item of shown) addSource(item.id, item.name);
    }
    if (discoveredCandidates.length) {
      const shown = discoveredCandidates.slice(0, 25);
      parts.push('Possible document deadlines to review (' + discoveredCandidates.length + '):\n' +
        shown.map(c => '- ' + c.title + ' — ' + c.dueDate.slice(0, 10) + ' (' + c.documentName + ')').join('\n'));
      for (const c of shown) addSource(c.documentId, c.documentName);
      if (shown.length < discoveredCandidates.length) notices.push('Only the first 25 dates are shown.');
    }
    if (skippedDuplicateCount) notices.push(skippedDuplicateCount + ' deadlines already have reminders.');
    if (documents.length && !pendingConfirmation) {
      const calculation = invoiceSum(question, documents, lookup.status !== 'fulfilled' || lookup.value.notices.length > 0);
      if (calculation) parts.push(calculation);
      const chosen: PassageSelection = needsCatalog || calculation ? { documents, unavailable: false, model: modelUsed }
        : await selectEvidence(question, documents, signal);
      modelUsed = chosen.model;
      if (chosen.inputTokens !== undefined || chosen.outputTokens !== undefined) usage = { inputTokens: chosen.inputTokens, outputTokens: chosen.outputTokens };
      if (chosen.unavailable) failed('select_passages', 'AI selection unavailable. Showing local matches');
      if (chosen.documents.length) {
        parts.push('Matching passages. Check dates and conditions in each source before relying on them.\n\n' +
          chosen.documents.map(doc => {
            const i = citations.findIndex(c => c.type === 'document' && c.documentId === doc.documentId);
            if (i === -1) citations.push(doc);
            else citations[i] = doc;
            const label = doc.documentName + (doc.pageNumber ? ', page ' + doc.pageNumber : '');
            return label + '\n' + doc.snippet!.split(/\r?\n/).map(line => '> ' + line).join('\n');
          }).join('\n\n'));
      }
    }
    const errors = toolActivities.filter(act => act.status === 'failed').map(act => act.label + '.');
    if (!parts.length && !pendingConfirmation) {
      parts.push(errors.length ? 'I could not verify the requested information. Please retry.' :
        'I could not find supporting evidence for that question. Try a document name or exact reference.');
    }
    let reply = [...errors, ...notices, ...parts].join('\n\n');

    // If confirmation is pending, append note
    if (pendingConfirmation) {
      if (pendingConfirmation.toolName === 'create_reminders_batch') {
        const count = Array.isArray(pendingConfirmation.payload?.reminders)
          ? pendingConfirmation.payload.reminders.length
          : 0;
        reply += `\n\n> 📋 **Approval Required**: I prepared **${count} reminders** extracted from your documents. Review them below and click **Confirm & Execute** to save them all.`;
        if (discoveredCandidates.length > count) reply += ` Only the first ${count} of ${discoveredCandidates.length} dates are included. Ask again after confirming to review the rest.`;
      } else {
        reply += `\n\n> 📋 **Approval Required**: I have prepared the reminder **"${pendingConfirmation.payload.title}"** for ${pendingConfirmation.payload.dueDate}. Please confirm below to schedule it in your timeline.`;
      }
    }

    return {
      reply,
      citations,
      linkedRecords,
      toolActivities,
      pendingConfirmation,
      modelUsed, usage,
    };
  }

}
