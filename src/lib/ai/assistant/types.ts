/**
 * Lifekeeper AI Life Assistant - Types & Interfaces
 */

export type RecordType =
  | 'subscription'
  | 'bill'
  | 'warranty'
  | 'asset'
  | 'reminder'
  | 'important_date';

export interface DocumentCitation {
  type: 'document';
  documentId: string;
  documentName: string;
  snippet?: string;
  pageNumber?: number;
  score?: number;
  url: string;
}

export interface RecordCitation {
  type: 'record';
  recordType: RecordType;
  recordId: string;
  title: string;
  subtitle?: string;
  details?: Record<string, any>;
  url: string;
}

export type Citation = DocumentCitation | RecordCitation;

export interface ToolActivity {
  id: string;
  toolName: string;
  label: string;
  status: 'running' | 'completed' | 'failed' | 'requires_confirmation';
  summary?: string;
  timestamp: string;
}

export interface PendingConfirmation {
  id: string;
  toolName: 'create_reminder' | 'update_record';
  title: string;
  description: string;
  payload: Record<string, any>;
  status: 'pending' | 'confirmed' | 'cancelled';
  createdAt: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: string;
  citations?: Citation[];
  linkedRecords?: RecordCitation[];
  toolActivities?: ToolActivity[];
  pendingConfirmation?: PendingConfirmation;
}

export interface AssistantConversation {
  id: string;
  title: string;
  updatedAt: string;
  messages: AssistantMessage[];
}

export interface SearchDocumentsArgs {
  query: string;
  limit?: number;
  category?: string;
}

export interface SearchRecordsArgs {
  type?: 'all' | RecordType;
  query?: string;
  limit?: number;
}

export interface GetUpcomingRemindersArgs {
  daysAhead?: number;
  status?: 'all' | 'UPCOMING' | 'SNOOZED' | 'OVERDUE' | 'COMPLETED';
}

export interface CalculateSubscriptionSpendingArgs {
  currency?: string;
}

export interface SuggestReminderArgs {
  title: string;
  dueDate: string;
  category?: string;
  priority?: string;
  notes?: string;
  relatedRecordType?: RecordType;
  relatedRecordId?: string;
}

export interface CreateReminderArgs {
  title: string;
  dueDate: string;
  category?: string;
  priority?: string;
  notes?: string;
  documentId?: string;
  subscriptionId?: string;
  billId?: string;
  warrantyId?: string;
  assetId?: string;
  confirmed?: boolean;
  confirmationId?: string;
}

export interface UpdateRecordArgs {
  recordType: RecordType;
  id: string;
  updates: Record<string, any>;
  confirmed?: boolean;
  confirmationId?: string;
}
