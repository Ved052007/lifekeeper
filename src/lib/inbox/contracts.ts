import { z } from 'zod';
import { DocumentClassificationEnum, type ExtractedIntelligence } from '@/lib/ai/intelligence/types';
import { findSourceExcerpt } from '@/lib/documents/source-evidence';
import { policyTerms } from '@/lib/documents/policy-terms';
import { computeWarrantyExpiration } from '@/lib/records/schemas';

export const isInboxDocumentId = (id: string) => /^inbox_[a-f0-9]{64}$/.test(id);

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const parsed = new Date(value);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, 'Enter a valid calendar date');

const label = z.string().trim().min(1).max(160);
const currency = z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/);
export const inboxReview = z.discriminatedUnion('action', [
  z.object({ action: z.literal('retry') }),
  z.object({ action: z.literal('reject') }),
  z.object({
    action: z.literal('accept'),
    runId: z.string().min(1),
    classification: DocumentClassificationEnum,
    asset: z.object({ name: label, currency, purchaseDate: date.optional() }).optional(),
    policyAssetId: z.string().min(1).max(200).optional(),
    expense: z.object({ provider: label, amount: z.number().finite().nonnegative().max(999999999), currency, date, paid: z.boolean() }).optional(),
    reminder: z.object({ title: label, date, warranty: z.boolean() }).optional(),
  }),
]).refine(value => value.action !== 'accept' || !value.reminder?.warranty || !!value.asset, 'A warranty reminder needs an asset')
  .refine(value => value.action !== 'accept' || !value.policyAssetId || (value.classification === 'INSURANCE' && !value.asset),
    'Choose an existing policy asset or create an asset');
export type InboxReview = z.infer<typeof inboxReview>;

export function inboxSuggestions(text: string, intelligence: ExtractedIntelligence) {
  const item = /^\s*(?:item|product|equipment)\s*:\s*([^\r\n]{1,160})/im.exec(text);
  const warranty = /^\s*(?:(?:limited\s+)?warranty(?:\s+(?:period|duration))?|guarantee)\s*:\s*(\d{1,3}\s*(?:days?|months?|years?))\b/im.exec(text);
  const warrantyDate = /^\s*warranty\s+(?:expires(?:\s+on)?|expiration(?:\s+date)?)\s*:\s*(\d{4}-\d{2}-\d{2})\b/im.exec(text);
  const verified = <T>(field: { value?: T; sourceText?: string | null }) =>
    findSourceExcerpt(text, field.sourceText) ? field.value ?? null : null;
  const documentDate = verified(intelligence.documentDate);
  const duration = warranty?.[1] ?? verified(intelligence.warrantyDuration);
  const explicitExpiry = warrantyDate && date.safeParse(warrantyDate[1]).success ? warrantyDate[1] : null;
  const expiry = explicitExpiry ?? (documentDate && duration
    ? computeWarrantyExpiration(documentDate, duration)?.toISOString().slice(0, 10) ?? null : null);
  const dateField = [intelligence.dueDate, intelligence.renewalDate, intelligence.expirationDate].find(field => verified(field));
  const dueDate = verified(intelligence.dueDate);
  const isReceipt = intelligence.classification.value === 'RECEIPT';
  const durationEvidence = warranty?.[0].trim() ?? findSourceExcerpt(text, intelligence.warrantyDuration.sourceText)?.text;
  const currencyValue = verified(intelligence.currency);
  const explicitCurrency = currencyValue && currency.safeParse(currencyValue).success && new RegExp(`\\b${currencyValue}\\b`, 'i').test(text);
  const policyExpiry = intelligence.classification.value === 'INSURANCE' ? policyTerms(text).expiry : null;

  return {
    item: item?.[1].trim() || null,
    itemEvidence: item?.[0].trim() || null,
    merchant: verified(intelligence.vendor) || verified(intelligence.issuer),
    amount: verified(intelligence.amount),
    currency: explicitCurrency ? currencyValue : null,
    purchaseDate: documentDate,
    dueDate,
    expenseDate: dueDate ?? (isReceipt ? documentDate : null),
    reminderDate: expiry || policyExpiry?.value || dateField?.value || null,
    warrantyDate: expiry,
    policyExpiry: policyExpiry?.value ?? null,
    reminderEvidence: (explicitExpiry ? warrantyDate?.[0].trim() : expiry ? durationEvidence : policyExpiry?.excerpt ?? dateField?.sourceText) ?? null,
  };
}
