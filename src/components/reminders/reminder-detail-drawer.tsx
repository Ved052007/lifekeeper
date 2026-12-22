'use client';

import { deadlineLabel } from '@/lib/reminders/calendar';
import * as React from 'react';
import Link from 'next/link';
import { formatRecordCurrency } from '@/lib/records/spending';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ConnectionLink } from '@/components/life-graph/connection-link';
import {
  Calendar,
  Clock,
  Repeat,
  FileText,
  CreditCard,
  ShieldCheck,
  CheckCircle2,
  Pencil,
  Trash2,
  ExternalLink,
  RotateCcw,
  Send,
} from 'lucide-react';
import {
  ReminderItem,
  CATEGORY_BADGE_STYLE,
  PRIORITY_BADGE_STYLE,
  STATUS_BADGE_STYLE,
  formatUrgencyText,
  isClosedReminder,
} from './types';

interface ReminderDetailDrawerProps {
  timeZone?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reminder: ReminderItem | null;
  onEdit: (reminder: ReminderItem) => void;
  onSnooze: (reminder: ReminderItem) => void;
  onComplete: (reminder: ReminderItem) => void;
  onDismiss: (reminder: ReminderItem) => void;
  onDelete: (reminder: ReminderItem) => void;
  onReopen: (reminder: ReminderItem) => void;
}

export function ReminderDetailDrawer({
  timeZone,
  open,
  onOpenChange,
  reminder,
  onEdit,
  onSnooze,
  onComplete,
  onDismiss,
  onDelete,
  onReopen,
}: ReminderDetailDrawerProps) {
  if (!reminder) return null;

  const catStyle = CATEGORY_BADGE_STYLE[reminder.category] || CATEGORY_BADGE_STYLE.CUSTOM;
  const prioStyle = PRIORITY_BADGE_STYLE[reminder.priority] || PRIORITY_BADGE_STYLE.MEDIUM;
  const statusStyle = STATUS_BADGE_STYLE[reminder.status] || STATUS_BADGE_STYLE.UPCOMING;

  const formattedDueDate = deadlineLabel(new Date(reminder.dueDate), timeZone).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const formattedReminderDate = reminder.reminderDate
    ? deadlineLabel(new Date(reminder.reminderDate), timeZone).toLocaleDateString('en-US', {
        timeZone: 'UTC',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null;

  const isFinished = isClosedReminder(reminder);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto bg-card border-border text-foreground">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-[10px] uppercase font-semibold px-2 py-0.5 rounded border ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}
            >
              {catStyle.label}
            </span>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${prioStyle}`}>
              {reminder.priority} PRIORITY
            </span>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${statusStyle}`}>
              {reminder.status}
            </span>
            {reminder.isRecurring && (
              <Badge variant="outline" size="sm" className="text-[10px] gap-1">
                <Repeat className="size-3" />
                {reminder.recurrenceRule || 'RECURRING'}
              </Badge>
            )}
          </div>

          <DialogTitle className="font-serif text-2xl font-normal text-foreground pt-1">
            {reminder.title}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground flex items-center gap-2">
            <span className={reminder.isOverdue ? 'text-red-600 font-semibold' : 'text-forest'}>
              {formatUrgencyText(reminder)}
            </span>
            <span>&bull;</span>
            <span>Target: {formattedDueDate}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <ConnectionLink source={{ kind: 'REMINDER', id: reminder.id }} />
          {/* Due & Alert Settings Card */}
          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-lg border border-border/80 bg-stone-50/50">
            <div>
              <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider block">
                Target Deadline
              </span>
              <div className="text-sm font-semibold text-foreground mt-0.5 flex items-center gap-1.5">
                <Calendar className="size-4 text-forest" />
                <span>{formattedDueDate}</span>
              </div>
              <span className="text-[11px] text-muted-foreground block mt-0.5">
                {reminder.daysUntilDue > 0
                  ? `In ${reminder.daysUntilDue} days`
                  : reminder.daysUntilDue === 0
                  ? 'Due today'
                  : `Overdue by ${reminder.daysOverdue} days`}
              </span>
            </div>

            <div>
              <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider block">
                Lead Alert Window
              </span>
              <div className="text-sm font-semibold text-foreground mt-0.5 flex items-center gap-1.5">
                <Clock className="size-4 text-forest" />
                <span>{reminder.reminderLeadDays} days notice</span>
              </div>
              <span className="text-[11px] text-muted-foreground block mt-0.5">
                {formattedReminderDate ? `Alerts trigger: ${formattedReminderDate}` : 'On due date'}
              </span>
            </div>
          </div>

          {/* Description */}
          {reminder.description && (
            <div>
              <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider block mb-1">
                Notes &amp; Details
              </span>
              <p className="text-xs text-foreground bg-stone-50/40 p-3 rounded border border-border/60 whitespace-pre-wrap">
                {reminder.description}
              </p>
            </div>
          )}

          {/* Connected Documents & Records */}
          <div className="space-y-2">
            <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider block">
              Connected Records &amp; Source Documents
            </span>

            {reminder.document && (
              <div className="flex items-center justify-between p-2.5 rounded-md border border-border bg-card">
                <div className="flex items-center gap-2">
                  <FileText className="size-4 text-forest" />
                  <div>
                    <div className="text-xs font-medium text-foreground">{reminder.document.name}</div>
                    <div className="text-[10px] text-muted-foreground">{reminder.document.documentType}</div>
                  </div>
                </div>
                <Link
                  href={`/documents?id=${reminder.document.id}`}
                  className="text-xs text-forest hover:underline flex items-center gap-1"
                >
                  <span>Open</span>
                  <ExternalLink className="size-3" />
                </Link>
              </div>
            )}

            {reminder.subscription && (
              <div className="flex items-center justify-between p-2.5 rounded-md border border-border bg-card">
                <div className="flex items-center gap-2">
                  <CreditCard className="size-4 text-forest" />
                  <div>
                    <div className="text-xs font-medium text-foreground">{reminder.subscription.name}</div>
                    <div className="text-[10px] text-muted-foreground">Provider: {reminder.subscription.provider}</div>
                  </div>
                </div>
                <Link
                  href="/records?tab=subscriptions"
                  className="text-xs text-forest hover:underline flex items-center gap-1"
                >
                  <span>View Sub</span>
                  <ExternalLink className="size-3" />
                </Link>
              </div>
            )}

            {reminder.bill && (
              <div className="flex items-center justify-between p-2.5 rounded-md border border-border bg-card">
                <div className="flex items-center gap-2">
                  <CreditCard className="size-4 text-forest" />
                  <div>
                    <div className="text-xs font-medium text-foreground">{reminder.bill.provider} Bill</div>
                    <div className="text-[10px] text-muted-foreground">
                      Amount: {formatRecordCurrency(reminder.bill.amount, reminder.bill.currency)}
                    </div>
                  </div>
                </div>
                <Link
                  href="/records?tab=bills"
                  className="text-xs text-forest hover:underline flex items-center gap-1"
                >
                  <span>View Bill</span>
                  <ExternalLink className="size-3" />
                </Link>
              </div>
            )}

            {reminder.warranty && (
              <div className="flex items-center justify-between p-2.5 rounded-md border border-border bg-card">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-forest" />
                  <div>
                    <div className="text-xs font-medium text-foreground">{reminder.warranty.product} Warranty</div>
                    <div className="text-[10px] text-muted-foreground">
                      Expires: {reminder.warranty.expirationDate ? new Date(reminder.warranty.expirationDate).toLocaleDateString(undefined, { timeZone: 'UTC' }) : '—'}
                    </div>
                  </div>
                </div>
                <Link
                  href="/records?tab=warranties"
                  className="text-xs text-forest hover:underline flex items-center gap-1"
                >
                  <span>View Warranty</span>
                  <ExternalLink className="size-3" />
                </Link>
              </div>
            )}

            {reminder.asset && (
              <div className="flex items-center justify-between p-2.5 rounded-md border border-border bg-card">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-forest" />
                  <div>
                    <div className="text-xs font-medium text-foreground">{reminder.asset.name}</div>
                    <div className="text-[10px] text-muted-foreground">Category: {reminder.asset.category}</div>
                  </div>
                </div>
                <Link
                  href="/records?tab=assets"
                  className="text-xs text-forest hover:underline flex items-center gap-1"
                >
                  <span>View Asset</span>
                  <ExternalLink className="size-3" />
                </Link>
              </div>
            )}

            {!reminder.document && !reminder.subscription && !reminder.bill && !reminder.warranty && !reminder.asset && (
              <p className="text-xs text-muted-foreground italic">No linked documents or records.</p>
            )}
          </div>

          {/* Delivery History & Scheduled Notifications */}
          <div className="space-y-2 pt-1 border-t border-border">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider block">
                Notification Delivery Audit
              </span>
              <span className="text-[11px] text-muted-foreground">
                App Reminder vs Delivered Notifications
              </span>
            </div>

            <div className="p-3 rounded-lg border border-border/80 bg-stone-50/40 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Configured Channels:</span>
                <span className="font-medium text-foreground">
                  {[
                    reminder.channels?.inApp !== false && 'In-App',
                    reminder.channels?.email && 'Email',
                    reminder.channels?.push && 'Push',
                  ]
                    .filter(Boolean)
                    .join(', ') || 'None'}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">External Notification Dispatches:</span>
                <span className="font-semibold text-foreground">
                  {reminder.deliveryCount > 0 ? `${reminder.deliveryCount} dispatched` : '0 dispatched (pending schedule)'}
                </span>
              </div>

              {reminder.deliveryHistory && reminder.deliveryHistory.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-border/60">
                  <span className="text-[10px] text-muted-foreground uppercase tracking-wider block">
                    Recent Delivery Logs:
                  </span>
                  {reminder.deliveryHistory.slice(-4).map((del) => (
                    <div
                      key={del.id}
                      className="text-[11px] flex items-center justify-between p-1.5 rounded bg-card border border-border/60"
                    >
                      <div className="flex items-center gap-1.5">
                        <Send className="size-3 text-forest" />
                        <span className="font-medium uppercase text-[10px]">{del.channel}</span>
                        {del.recipient && <span className="text-muted-foreground truncate max-w-[150px]">({del.recipient})</span>}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(del.deliveredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                            del.status === 'DELIVERED' || del.status === 'ACCEPTED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {del.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-border">
          <div className="flex items-center gap-1.5 mr-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onEdit(reminder)}
              className="text-xs h-8 border-border"
            >
              <Pencil className="size-3.5 mr-1" />
              Edit
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onDelete(reminder)}
              className="text-xs h-8 text-red-600 hover:text-red-700 hover:bg-red-50 border-border"
            >
              <Trash2 className="size-3.5 mr-1" />
              Delete
            </Button>
          </div>

          <div className="flex items-center gap-2">
            {!isFinished && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onSnooze(reminder)}
                  className="text-xs h-8 border-border"
                >
                  <Clock className="size-3.5 mr-1" />
                  Snooze
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onDismiss(reminder)}
                  className="text-xs h-8 border-border"
                >
                  Dismiss
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onComplete(reminder)}
                  className="text-xs h-8 bg-forest hover:bg-forest/90 text-white"
                >
                  <CheckCircle2 className="size-3.5 mr-1" />
                  Mark Complete
                </Button>
              </>
            )}

            {isFinished && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onReopen(reminder)}
                className="text-xs h-8 border-border"
              >
                <RotateCcw className="size-3.5 mr-1" />
                Reopen Reminder
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
