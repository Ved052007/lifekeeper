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
import type { NotificationPreferences } from '@/lib/reminders/types';
import { BellRing, Mail, Smartphone, AlertCircle, CheckCircle2 } from 'lucide-react';

interface NotificationPreferencesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function NotificationPreferencesContent({
  onClose,
}: {
  onClose: () => void;
}) {
  const [inApp, setInApp] = React.useState(true);
  const [email, setEmail] = React.useState(true);
  const [push, setPush] = React.useState(false);
  const [sms, setSms] = React.useState(false);
  const [defaultLeadDays, setDefaultLeadDays] = React.useState('7');
  const [digestTime, setDigestTime] = React.useState('09:00');
  const [notifyOnOverdue, setNotifyOnOverdue] = React.useState(true);
  const [dailySummaryEmail, setDailySummaryEmail] = React.useState(false);

  const [loading, setLoading] = React.useState(true);
  const [loaded, setLoaded] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const res = await fetch('/api/v1/reminders/preferences');
        if (cancelled) return;
        if (!res.ok) throw new Error('Preferences unavailable');
        const data = await res.json();
        if (!data?.preferences) throw new Error('Preferences unavailable');
        if (!cancelled) {
          setLoaded(true);
          const p = data.preferences as NotificationPreferences;
          setInApp(p.inApp);
          setEmail(p.email);
          setPush(p.push);
          setSms(p.sms);
          setDefaultLeadDays(String(p.defaultLeadDays ?? 7));
          setDigestTime(p.digestTime || '09:00');
          setNotifyOnOverdue(p.notifyOnOverdue !== false);
          setDailySummaryEmail(Boolean(p.dailySummaryEmail));
        }
      } catch {
        if (!cancelled) setError('Could not load settings. Reopen this dialog to try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loaded || saving) return;
    setSaving(true);
    setError(null);

    try {
      const payload: NotificationPreferences = {
        inApp,
        email,
        push,
        sms,
        defaultLeadDays: Number(defaultLeadDays),
        digestTime,
        notifyOnOverdue,
        dailySummaryEmail,
      };

      const res = await fetch('/api/v1/reminders/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save preferences');

      setSavedSuccess(true);
      setTimeout(() => {
        onClose();
      }, 700);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update preferences');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4 pt-1">
      {error && (
        <div className="p-2.5 text-xs bg-red-50 text-red-800 border border-red-200 rounded flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {savedSuccess && (
        <div className="p-2.5 text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 rounded flex items-center gap-2">
          <CheckCircle2 className="size-4 shrink-0" />
          <span>Preferences saved successfully!</span>
        </div>
      )}

      <div className="space-y-2.5 border rounded-lg p-3 bg-stone-50/50">
        <span className="text-xs font-semibold text-foreground uppercase tracking-wider">
          Alert Delivery Channels
        </span>

        <label className="flex items-center justify-between p-2 rounded bg-background border border-border/80 cursor-pointer">
          <div className="flex items-center gap-2 text-xs">
            <BellRing className="size-4 text-forest" />
            <div>
              <div className="font-medium">In-App Alerts</div>
              <div className="text-[11px] text-muted-foreground">Show alerts in the notification center</div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={inApp}
            onChange={(e) => setInApp(e.target.checked)}
            className="rounded border-border text-forest focus:ring-forest"
          />
        </label>

        <label className="flex items-center justify-between p-2 rounded bg-background border border-border/80 cursor-pointer">
          <div className="flex items-center gap-2 text-xs">
            <Mail className="size-4 text-forest" />
            <div>
              <div className="font-medium">Email Notifications</div>
              <div className="text-[11px] text-muted-foreground">Allow email for reminders with email selected</div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={email}
            onChange={(e) => setEmail(e.target.checked)}
            className="rounded border-border text-forest focus:ring-forest"
          />
        </label>

        <label className="flex items-center justify-between p-2 rounded bg-background border border-border/80 cursor-pointer">
          <div className="flex items-center gap-2 text-xs">
            <Smartphone className="size-4 text-forest" />
            <div>
              <div className="font-medium">Mobile Push Notifications</div>
              <div className="text-[11px] text-muted-foreground">Push delivery is currently unavailable</div>
            </div>
          </div>
          <input
            type="checkbox"
            disabled
            checked={push}
            onChange={(e) => setPush(e.target.checked)}
            className="rounded border-border text-forest focus:ring-forest"
          />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-foreground mb-1">
            Default Notice Window
          </label>
          <select
            value={defaultLeadDays}
            onChange={(e) => setDefaultLeadDays(e.target.value)}
            className="w-full h-9 rounded-md border border-border bg-background px-3 text-xs text-foreground"
          >
            <option value="0">On the due date</option>
            <option value="1">1 day before</option>
            <option value="3">3 days before</option>
            <option value="7">7 days before (1 week)</option>
            <option value="14">14 days before</option>
            <option value="30">30 days before</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-foreground mb-1">
            Digest time (delivery unavailable)
          </label>
          <Input
            disabled
            type="time"
            value={digestTime}
            onChange={(e) => setDigestTime(e.target.value)}
            className="h-9 text-xs bg-background border-border"
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-xs cursor-pointer pt-1">
        <input
          type="checkbox"
          checked={notifyOnOverdue}
          onChange={(e) => setNotifyOnOverdue(e.target.checked)}
          className="rounded border-border text-forest focus:ring-forest"
        />
        <span className="text-muted-foreground">
          Notify me when a reminder becomes overdue
        </span>
      </label>

      <DialogFooter className="pt-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          className="text-xs border-border"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={saving || loading || !loaded}
          className="text-xs bg-forest hover:bg-forest/90 text-white"
        >
          {saving ? 'Saving...' : 'Save Settings'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function NotificationPreferencesDialog({
  open,
  onOpenChange,
}: NotificationPreferencesDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-card border-border text-foreground">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Badge variant="sage" size="sm" className="text-[10px]">
              DELIVERY PREFERENCES
            </Badge>
          </div>
          <DialogTitle className="font-serif text-xl font-normal text-foreground">
            Notification Settings
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Configure how and when Lifekeeper alerts you for upcoming renewals and due dates.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <NotificationPreferencesContent onClose={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}
