'use client';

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
import { Badge } from '@/components/ui/badge';
import { ReminderItem } from './types';
import { Clock, Calendar, AlertCircle } from 'lucide-react';

interface SnoozeReminderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reminder: ReminderItem | null;
  onSnoozed: () => void;
}

function SnoozeReminderForm({
  reminder,
  onSnoozed,
  onClose,
}: {
  reminder: ReminderItem | null;
  onSnoozed: () => void;
  onClose: () => void;
}) {
  const [mode, setMode] = React.useState<'PRESET' | 'CUSTOM'>('PRESET');
  const [presetDays, setPresetDays] = React.useState<number>(1);
  const [customDate, setCustomDate] = React.useState(() => {
    const in3Days = new Date();
    in3Days.setUTCDate(in3Days.getUTCDate() + 3);
    return in3Days.toISOString().split('T')[0];
  });
  const [reason, setReason] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSnooze = async () => {
    if (!reminder) return;
    setError(null);
    setSaving(true);

    try {
      let payload: any = {};
      if (mode === 'PRESET') {
        payload = { days: presetDays, reason: reason.trim() || undefined };
      } else {
        if (!customDate) {
          setError('Please select a custom snooze date');
          setSaving(false);
          return;
        }
        payload = { snoozeUntil: new Date(customDate).toISOString(), reason: reason.trim() || undefined };
      }

      const res = await fetch(`/api/v1/reminders/${reminder.id}/snooze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to snooze reminder');
      }

      onSnoozed();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to snooze reminder');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 pt-2">
      {error && (
        <div className="p-2.5 text-xs bg-red-50 text-red-800 border border-red-200 rounded flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => {
            setMode('PRESET');
            setPresetDays(1);
          }}
          className={`p-3 rounded-lg border text-center transition-all ${
            mode === 'PRESET' && presetDays === 1
              ? 'border-forest bg-sage/30 text-forest font-medium'
              : 'border-border bg-background hover:bg-stone-50 text-foreground'
          }`}
        >
          <Clock className="size-4 mx-auto mb-1 opacity-70" />
          <div className="text-xs">Tomorrow</div>
          <div className="text-[10px] text-muted-foreground">+1 day</div>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('PRESET');
            setPresetDays(3);
          }}
          className={`p-3 rounded-lg border text-center transition-all ${
            mode === 'PRESET' && presetDays === 3
              ? 'border-forest bg-sage/30 text-forest font-medium'
              : 'border-border bg-background hover:bg-stone-50 text-foreground'
          }`}
        >
          <Clock className="size-4 mx-auto mb-1 opacity-70" />
          <div className="text-xs">In 3 Days</div>
          <div className="text-[10px] text-muted-foreground">+3 days</div>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('PRESET');
            setPresetDays(7);
          }}
          className={`p-3 rounded-lg border text-center transition-all ${
            mode === 'PRESET' && presetDays === 7
              ? 'border-forest bg-sage/30 text-forest font-medium'
              : 'border-border bg-background hover:bg-stone-50 text-foreground'
          }`}
        >
          <Calendar className="size-4 mx-auto mb-1 opacity-70" />
          <div className="text-xs">Next Week</div>
          <div className="text-[10px] text-muted-foreground">+7 days</div>
        </button>
      </div>

      <div className="pt-1">
        <button
          type="button"
          onClick={() => setMode('CUSTOM')}
          className={`text-xs font-medium hover:underline ${
            mode === 'CUSTOM' ? 'text-forest' : 'text-muted-foreground'
          }`}
        >
          Or pick a custom date &rarr;
        </button>
      </div>

      {mode === 'CUSTOM' && (
        <div>
          <label className="block text-xs font-medium text-foreground mb-1">
            Custom Snooze Date
          </label>
          <Input
            type="date"
            value={customDate}
            onChange={(e) => setCustomDate(e.target.value)}
            className="h-9 text-xs bg-background border-border"
          />
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-foreground mb-1">
          Reason / Follow-up Note (Optional)
        </label>
        <Input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Waiting for next paycheck or pending vendor callback"
          className="h-9 text-xs bg-background border-border"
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
          type="button"
          size="sm"
          onClick={handleSnooze}
          disabled={saving}
          className="text-xs bg-forest hover:bg-forest/90 text-white"
        >
          {saving ? 'Snoozing...' : 'Confirm Snooze'}
        </Button>
      </DialogFooter>
    </div>
  );
}

export function SnoozeReminderDialog({
  open,
  onOpenChange,
  reminder,
  onSnoozed,
}: SnoozeReminderDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-card border-border text-foreground">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Badge variant="sage" size="sm" className="text-[10px]">
              SNOOZE ALERT
            </Badge>
          </div>
          <DialogTitle className="font-serif text-xl font-normal text-foreground">
            Snooze Reminder
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Temporarily silence alerts for &ldquo;{reminder?.title}&rdquo;. Notifications will resume on the snoozed date.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <SnoozeReminderForm
            key={reminder ? reminder.id : 'new'}
            reminder={reminder}
            onSnoozed={onSnoozed}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
