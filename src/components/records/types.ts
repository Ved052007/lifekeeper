import type { Money } from '@/lib/records/spending';
import type { ExtractedIntelligence } from '@/lib/ai/intelligence/types';

export interface LinkedDocumentSummary {
  id: string;
  name: string;
  mimeType: string;
  documentType: string;
  size?: number;
  createdAt?: string;
}

export interface LinkedImportantDateSummary {
  id: string;
  title: string;
  dueDate: string;
  status: string;
}

export interface SubscriptionRecord {
  id: string;
  name: string;
  provider: string;
  price: number;
  currency: string;
  billingFrequency: string;
  nextPaymentDate: string | null;
  startDate: string | null;
  status: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  documents: LinkedDocumentSummary[];
  importantDates?: LinkedImportantDateSummary[];
}

export interface BillRecord {
  id: string;
  provider: string;
  amount: number;
  currency: string;
  dueDate: string;
  billingFrequency: string;
  paymentStatus: string;
  paidAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  documents: LinkedDocumentSummary[];
  importantDates?: LinkedImportantDateSummary[];
}

export interface WarrantyRecord {
  id: string;
  product: string;
  manufacturer: string | null;
  purchaseDate: string | null;
  warrantyDuration: string | null;
  expirationDate: string | null;
  receiptDocumentId: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  receiptDocument: LinkedDocumentSummary | null;
  assets?: Array<{ id: string; name: string; category: string; purchaseDate: string | null }>;
  importantDates?: LinkedImportantDateSummary[];
}

export interface AssetRecord {
  id: string;
  name: string;
  category: string;
  description: string | null;
  identifier: string | null;
  purchaseDate: string | null;
  purchasePrice: number | null;
  estimatedValue: number | null;
  currency: string;
  warrantyId: string | null;
  receiptDocumentId: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  receiptDocument: LinkedDocumentSummary | null;
  warranty: {
    id: string;
    product: string;
    manufacturer: string | null;
    warrantyDuration: string | null;
    expirationDate: string | null;
    receiptDocumentId: string | null;
  } | null;
  documents?: LinkedDocumentSummary[];
  reminders?: LinkedImportantDateSummary[];
}

export interface ImportantDateRecord {
  id: string;
  title: string;
  description: string | null;
  category: string;
  dueDate: string;
  reminderDate: string | null;
  reminderLeadDays: number;
  reminderChannels: { inApp?: boolean; email?: boolean } | null;
  status: string;
  priority: string;
  isRecurring: boolean;
  recurrenceRule: string | null;
  documentId: string | null;
  assetId: string | null;
  subscriptionId: string | null;
  billId: string | null;
  warrantyId: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  document: LinkedDocumentSummary | null;
  asset: { id: string; name: string; category: string } | null;
  subscription: { id: string; name: string; provider: string } | null;
  bill: { id: string; provider: string; amount: number; currency: string } | null;
  warranty: { id: string; product: string; expirationDate: string | null } | null;
}

export interface ApprovedDocumentOption {
  id: string;
  name: string;
  documentType: string;
  mimeType: string;
  createdAt: string;
  intelligence: ExtractedIntelligence | null;
}

export interface RecordsSummaryData {
  authenticated: boolean;
  counts: {
    subscriptions: number;
    activeSubscriptions: number;
    bills: number;
    unpaidBills: number;
    warranties: number;
    expiringWarranties: number;
    assets: number;
    importantDates: number;
    upcomingImportantDates: number;
  };
  metrics: {
    monthlySubscriptionSpend: Money[];
    unpaidBillsTotal: Money[];
    totalAssetValue: Money[];
  };
  vaultDocuments: LinkedDocumentSummary[];
  approvedDocuments: ApprovedDocumentOption[];
  linkOptions: {
    subscriptions: Array<{ id: string; label: string }>;
    bills: Array<{ id: string; label: string }>;
    warranties: Array<{ id: string; label: string; expirationDate?: string | null; warrantyDuration?: string | null }>;
    assets: Array<{ id: string; label: string }>;
  };
}

export const FREQUENCY_LABELS: Record<string, string> = {
  WEEKLY: 'Weekly',
  BIWEEKLY: 'Bi-weekly',
  MONTHLY: 'Monthly',
  QUARTERLY: 'Quarterly',
  SEMI_ANNUAL: 'Semi-Annual',
  ANNUAL: 'Annual',
  ONE_TIME: 'One-Time',
};

export const LIFE_CATEGORY_LABELS: Record<string, string> = {
  INSURANCE: 'Insurance',
  HEALTH_MEDICAL: 'Health & Medical',
  LEGAL_ESTATE: 'Legal & Estate',
  TAXES_FINANCE: 'Taxes & Finance',
  FAMILY_IDENTITY: 'Family & Identity',
  PROPERTY_VEHICLE: 'Property & Vehicle',
  RECEIPTS_WARRANTIES: 'Electronics & Purchases',
  EMPLOYMENT_CAREER: 'Employment & Career',
  PERSONAL: 'Personal',
};

export function formatShortDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });
}

export function toDateInputValue(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
}
