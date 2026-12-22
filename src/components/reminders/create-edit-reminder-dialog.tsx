'use client';

import { calendarDay, deadlineLabel } from '@/lib/reminders/calendar';
import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ReminderItem } from './types';
import type { LinkedDocumentSummary, RecordsSummaryData } from '@/components/records/types';
import type { ReminderCategory, RecurrenceRule } from '@/lib/reminders/types';
import { BellRing, Repeat, AlertCircle } from 'lucide-react';

interface CreateEditReminderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reminder: ReminderItem | null;
  timeZone?: string | null;
  initialDueDate?: string;
  emailAvailable?: boolean;
  vaultDocuments?: LinkedDocumentSummary[];
  linkOptions?: RecordsSummaryData['linkOptions'];
  onSaved: () => void;
}

function getInitialRelated(reminder: ReminderItem | null): { type: 'NONE' | 'SUBSCRIPTION' | 'BILL' | 'WARRANTY' | 'ASSET'; id: string } {
  if (!reminder) return { type: 'NONE', id: '' };
  if (reminder.subscriptionId) return { type: 'SUBSCRIPTION', id: reminder.subscriptionId };
  if (reminder.billId) return { type: 'BILL', id: reminder.billId };
  if (reminder.warrantyId) return { type: 'WARRANTY', id: reminder.warrantyId };
  if (reminder.assetId) return { type: 'ASSET', id: reminder.assetId };
  return { type: 'NONE', id: '' };
}

function CreateEditReminderForm({
  reminder,
  timeZone,
  initialDueDate,
  emailAvailable = false,
  vaultDocuments = [],
  linkOptions = { subscriptions: [], bills: [], warranties: [], assets: [] },
  onSaved,
  onClose,
}: {
  reminder: ReminderItem | null;
  timeZone?: string | null;
  initialDueDate?: string;
  emailAvailable?: boolean;
  vaultDocuments?: LinkedDocumentSummary[];
  linkOptions?: RecordsSummaryData['linkOptions'];
  onSaved: () => void;
  onClose: () => void;
}) {
  const isEditing = Boolean(reminder);
  const initialRelated = getInitialRelated(reminder);

  const [title, setTitle] = React.useState(reminder?.title || '');
  const [description, setDescription] = React.useState(reminder?.description || '');
  const [category, setCategory] = React.useState<ReminderCategory>(reminder?.category || 'CUSTOM');
  const originalDay = reminder?.dueDate
    ? deadlineLabel(new Date(reminder.dueDate), timeZone).toISOString().slice(0, 10)
    : null;
  const [dueDate, setDueDate] = React.useState(() => {
    if (originalDay) return originalDay;
    if (initialDueDate) return initialDueDate;
    const tomorrow = calendarDay(new Date(), timeZone);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    return tomorrow.toISOString().slice(0, 10);
  });
  const [leadDays, setLeadDays] = React.useState(reminder ? String(reminder.reminderLeadDays ?? 7) : '');
  const [priority, setPriority] = React.useState<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>(reminder?.priority || 'MEDIUM');
  const [isRecurring, setIsRecurring] = React.useState(Boolean(reminder?.isRecurring));
  const [recurrenceRule, setRecurrenceRule] = React.useState<RecurrenceRule>((reminder?.recurrenceRule as RecurrenceRule) || 'MONTHLY');
  const [emailNotify, setEmailNotify] = React.useState(reminder?.channels?.email === true);
  const [inAppNotify, setInAppNotify] = React.useState(reminder?.channels?.inApp !== false);

  // Linking options
  const [selectedDocId, setSelectedDocId] = React.useState<string>(reminder?.documentId || '');
  const [relatedType, setRelatedType] = React.useState<'NONE' | 'SUBSCRIPTION' | 'BILL' | 'WARRANTY' | 'ASSET'>(initialRelated.type);
  const [relatedId, setRelatedId] = React.useState<string>(initialRelated.id);

  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!title.trim()) {
      setFormError('Please enter a reminder title');
      return;
    }
    if (!dueDate) {
      setFormError('Please choose a reminder due date');
      return;
    }

    setSaving(true);
    try {
      // The form presents one record link. Leave any other existing links untouched.
      const recordId = (type: Exclude<typeof relatedType, 'NONE'>) => {
        if (relatedType === type && relatedId) return relatedId;
        return initialRelated.type === type ? null : undefined;
      };
      const payload = {
        title: title.trim(),
        description: description.trim() || (reminder?.description ? null : undefined),
        category,
        dueDate: reminder && originalDay === dueDate ? reminder.dueDate : new Date(dueDate).toISOString(),
        reminderLeadDays: leadDays === '' ? undefined : Number(leadDays),
        priority,
        isRecurring,
        recurrenceRule: isRecurring ? recurrenceRule : 'NONE',
        channels: {
          inApp: inAppNotify,
          ...(!isEditing && { email: false, push: false }),
          ...(emailAvailable && { email: emailNotify }),
        },
        documentId: selectedDocId || (reminder?.documentId ? null : undefined),
        subscriptionId: recordId('SUBSCRIPTION'),
        billId: recordId('BILL'),
        warrantyId: recordId('WARRANTY'),
        assetId: recordId('ASSET'),
      };

      const endpoint = isEditing ? `/api/v1/reminders/${reminder!.id}` : '/api/v1/reminders';
      const method = isEditing ? 'PATCH' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save reminder');
      }

      onSaved();
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'An error occurred while saving.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-2">
      {formError && (
        <div className="p-3 text-xs bg-red-50 text-red-800 border border-red-200 rounded-md flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {/* Title */}
      <div>
        <label className="block text-xs font-medium text-foreground mb-1">
          Reminder Title <span className="text-red-500">*</span>
        </label>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Geico Auto Insurance Renewal or Quarterly Tax Filing"
          required
          className="h-9 text-xs bg-background border-border"
        />
      </div>

      {/* Category & Priority */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-foreground mb-1">
            Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as ReminderCategory)}
            className="w-full h-9 rounded-md border border-border bg-background px-3 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground"
          >
            <option value="PAYMENTS">Payments (Bills, Invoices, Loans)</option>
            <option value="RENEWALS">Renewals (Insurance, Subscriptions)</option>
            <option value="WARRANTY_EXPIRATIONS">Warranty Expirations</option>
            <option value="DOCUMENT_EXPIRATIONS">Document Expirations (Passports, IDs)</option>
            <option value="APPOINTMENTS">Appointments (Health, Service)</option>
            <option value="PERSONAL_EVENTS">Personal Events &amp; Milestones</option>
            <option value="CUSTOM">Custom Reminder</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-foreground mb-1">
            Priority
          </label>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as typeof priority)}
            className="w-full h-9 rounded-md border border-border bg-background px-3 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground"
          >
            <option value="LOW">Low (Informational)</option>
            <option value="MEDIUM">Medium (Standard)</option>
            <option value="HIGH">High (Important deadline)</option>
            <option value="CRITICAL">Critical (Urgent legal / payment)</option>
          </select>
        </div>
      </div>

      {/* Due Date & Lead Days */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-foreground mb-1">
            Due / Expiration Date <span className="text-red-500">*</span>
          </label>
          <Input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            required
            className="h-9 text-xs bg-background border-border"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-foreground mb-1">
            Advance Notice (Lead Days)
          </label>
          <select
            value={leadDays}
            onChange={(e) => setLeadDays(e.target.value)}
            className="w-full h-9 rounded-md border border-border bg-background px-3 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground"
          >
            {!isEditing && <option value="">Use saved notice window</option>}
            <option value="0">On due date (0 days before)</option>
            <option value="1">1 day before</option>
            <option value="2">2 days before</option>
            <option value="3">3 days before</option>
            <option value="7">7 days before (1 week)</option>
            <option value="14">14 days before (2 weeks)</option>
            <option value="30">30 days before (1 month)</option>
            <option value="60">60 days before (2 months)</option>
          </select>
        </div>
      </div>

      {/* Recurrence Settings */}
      <div className="p-3.5 rounded-lg border border-border/80 bg-stone-50/50 dark:bg-stone-900/30 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Repeat className="size-4 text-forest" />
            <span className="text-xs font-medium text-foreground">Recurring Reminder</span>
          </div>
          <label className="flex items-center gap-2 cursor-pointer text-xs">
            <input
              type="checkbox"
              checked={isRecurring}
              onChange={(e) => setIsRecurring(e.target.checked)}
              className="rounded border-border text-forest focus:ring-forest"
            />
            <span className="text-muted-foreground">Repeat automatically</span>
          </label>
        </div>

        {isRecurring && (
          <div>
            <label className="block text-[11px] text-muted-foreground mb-1">
              Recurrence Frequency
            </label>
            <select
              value={recurrenceRule}
              onChange={(e) => setRecurrenceRule(e.target.value as RecurrenceRule)}
              className="w-full h-8 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
            >
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
              <option value="BIWEEKLY">Every 2 Weeks</option>
              <option value="MONTHLY">Monthly</option>
              <option value="QUARTERLY">Quarterly (Every 3 months)</option>
              <option value="SEMI_ANNUAL">Semi-Annually (Every 6 months)</option>
              <option value="ANNUAL">Annually (Once a year)</option>
            </select>
          </div>
        )}
      </div>

      {/* Notification Preferences */}
      <div className="p-3.5 rounded-lg border border-border/80 bg-stone-50/50 dark:bg-stone-900/30 space-y-2">
        <div className="flex items-center gap-2">
          <BellRing className="size-4 text-forest" />
          <span className="text-xs font-medium text-foreground">Notification Channels</span>
        </div>
        <div className="flex flex-wrap gap-4 text-xs pt-1">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={inAppNotify}
              onChange={(e) => setInAppNotify(e.target.checked)}
              className="rounded border-border text-forest focus:ring-forest"
            />
            <span>In-App Alerts</span>
          </label>
          {emailAvailable ? (
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={emailNotify} onChange={e => setEmailNotify(e.target.checked)} />
              <span>Email alerts</span>
            </label>
          ) : <span className="text-muted-foreground">Email is unavailable on this server.</span>}
        </div>
      </div>

      {/* Link to Document */}
      <div>
        <label className="block text-xs font-medium text-foreground mb-1">
          Link Supporting Document (Optional)
        </label>
        <select
          value={selectedDocId}
          onChange={(e) => setSelectedDocId(e.target.value)}
          className="w-full h-9 rounded-md border border-border bg-background px-3 text-xs text-foreground"
        >
          <option value="">No linked document</option>
          {vaultDocuments.map((doc) => (
            <option key={doc.id} value={doc.id}>
              {doc.name} ({doc.documentType})
            </option>
          ))}
        </select>
      </div>

      {/* Link to Personal Record */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-foreground mb-1">
            Link to Record Type
          </label>
          <select
            value={relatedType}
            onChange={(e) => {
              setRelatedType(e.target.value as typeof relatedType);
              setRelatedId('');
            }}
            className="w-full h-9 rounded-md border border-border bg-background px-3 text-xs text-foreground"
          >
            <option value="NONE">None</option>
            <option value="SUBSCRIPTION">Subscription</option>
            <option value="BILL">Bill</option>
            <option value="WARRANTY">Warranty</option>
            <option value="ASSET">Asset</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-foreground mb-1">
            Select Specific Record
          </label>
          <select
            value={relatedId}
            onChange={(e) => setRelatedId(e.target.value)}
            disabled={relatedType === 'NONE'}
            className="w-full h-9 rounded-md border border-border bg-background px-3 text-xs text-foreground disabled:opacity-50"
          >
            <option value="">Select a record...</option>
            {relatedType === 'SUBSCRIPTION' &&
              linkOptions.subscriptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            {relatedType === 'BILL' &&
              linkOptions.bills.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            {relatedType === 'WARRANTY' &&
              linkOptions.warranties.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.label}
                </option>
              ))}
            {relatedType === 'ASSET' &&
              linkOptions.assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
          </select>
        </div>
      </div>

      {/* Description / Notes */}
      <div>
        <label className="block text-xs font-medium text-foreground mb-1">
          Description / Notes (Optional)
        </label>
        <Textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. Account number, customer support phone, or policy terms to remember..."
          rows={3}
          className="text-xs bg-background border-border"
        />
      </div>

      <DialogFooter className="pt-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          disabled={saving}
          className="text-xs border-border"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={saving}
          className="text-xs bg-forest hover:bg-forest/90 text-white"
        >
          {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Reminder'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function CreateEditReminderDialog({
  open,
  onOpenChange,
  reminder,
  timeZone,
  initialDueDate,
  emailAvailable = false,
  vaultDocuments = [],
  linkOptions = { subscriptions: [], bills: [], warranties: [], assets: [] },
  onSaved,
}: CreateEditReminderDialogProps) {
  const isEditing = Boolean(reminder);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-card border-border text-foreground">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Badge variant="sage" size="sm" className="text-[10px]">
              {isEditing ? 'EDIT DEADLINE' : 'NEW REMINDER'}
            </Badge>
            <span className="text-xs text-muted-foreground uppercase tracking-wider">
              Lifecycle Tracking
            </span>
          </div>
          <DialogTitle className="font-serif text-2xl font-normal text-foreground">
            {isEditing ? 'Edit Milestone & Reminder' : 'Create New Milestone Reminder'}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Schedule renewal deadlines, bill due dates, warranty expirations, or custom household milestones.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <CreateEditReminderForm
            key={reminder ? reminder.id : 'new'}
            reminder={reminder}
            timeZone={timeZone}
            initialDueDate={initialDueDate}
            emailAvailable={emailAvailable}
            vaultDocuments={vaultDocuments}
            linkOptions={linkOptions}
            onSaved={onSaved}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
