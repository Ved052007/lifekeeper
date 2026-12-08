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
import { Badge } from '@/components/ui/badge';
import type { AIReminderSuggestion } from '@/lib/reminders/types';
import { Sparkles, Check, X, Calendar, AlertCircle, CheckCircle2 } from 'lucide-react';
import { CATEGORY_BADGE_STYLE } from './types';

interface AISuggestionsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApproved: () => void;
}

function AISuggestionsContent({
  onApproved,
  onClose,
}: {
  onApproved: () => void;
  onClose: () => void;
}) {
  const [suggestions, setSuggestions] = React.useState<AIReminderSuggestion[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [approvingId, setApprovingId] = React.useState<string | null>(null);
  const [dismissedIds, setDismissedIds] = React.useState<Set<string>>(new Set());

  React.useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const res = await fetch('/api/v1/reminders/suggestions');
        if (!res.ok) throw new Error('Failed to load AI suggestions');
        const data = await res.json();
        if (!cancelled) setSuggestions(data.suggestions || []);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to generate suggestions');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleApprove = async (suggestion: AIReminderSuggestion) => {
    setApprovingId(suggestion.id);
    setError(null);
    try {
      const res = await fetch('/api/v1/reminders/suggestions/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          suggestionId: suggestion.id,
          title: suggestion.title,
          category: suggestion.category,
          dueDate: suggestion.dueDate,
          reminderLeadDays: suggestion.reminderLeadDays,
          priority: suggestion.priority,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to approve suggestion');
      }

      setSuggestions((prev) => prev.filter((s) => s.id !== suggestion.id));
      onApproved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve reminder');
    } finally {
      setApprovingId(null);
    }
  };

  const handleDismiss = (id: string) => {
    setDismissedIds((prev) => new Set([...prev, id]));
    setSuggestions((prev) => prev.filter((s) => s.id !== id));
  };

  const visibleSuggestions = suggestions.filter((s) => !dismissedIds.has(s.id));

  return (
    <div className="space-y-3 pt-1">
      {error && (
        <div className="p-3 text-xs bg-red-50 text-red-800 border border-red-200 rounded-md flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs text-muted-foreground space-y-2">
          <Sparkles className="size-6 text-forest mx-auto animate-spin" />
          <p>Scanning vault records and document intelligence...</p>
        </div>
      ) : visibleSuggestions.length === 0 ? (
        <div className="py-10 text-center space-y-2 border border-dashed border-border rounded-lg bg-stone-50/50">
          <CheckCircle2 className="size-8 text-forest mx-auto opacity-80" />
          <h4 className="text-sm font-medium text-foreground">All Deadlines Protected</h4>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            No unreminded deadlines were found. All your active policies, bills, subscriptions, and warranties currently have reminders scheduled.
          </p>
        </div>
      ) : (
        visibleSuggestions.map((sug) => {
          const catConfig = CATEGORY_BADGE_STYLE[sug.category] || CATEGORY_BADGE_STYLE.CUSTOM;
          const formattedDate = new Date(sug.dueDate).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          });

          return (
            <div
              key={sug.id}
              className="p-4 rounded-lg border border-border bg-stone-50/40 hover:bg-stone-50/80 transition-all space-y-2"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] uppercase font-semibold px-2 py-0.5 rounded border ${catConfig.bg} ${catConfig.text} ${catConfig.border}`}
                  >
                    {catConfig.label}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Source: <strong className="text-foreground">{sug.sourceLabel}</strong>
                  </span>
                </div>
                <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Calendar className="size-3.5 text-forest" />
                  <span>Due: <strong className="text-foreground">{formattedDate}</strong></span>
                  <span className="text-[10px] text-muted-foreground">
                    ({sug.reminderLeadDays}d lead notice)
                  </span>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium text-foreground">{sug.title}</h4>
                <p className="text-xs text-muted-foreground mt-0.5">{sug.description}</p>
              </div>

              <div className="p-2 rounded bg-card border border-border/60 text-[11px] text-muted-foreground flex items-start gap-1.5">
                <Sparkles className="size-3.5 text-forest shrink-0 mt-0.5" />
                <span>{sug.reason}</span>
                <span className="ml-auto font-mono text-[10px] text-forest shrink-0">
                  {(sug.confidence * 100).toFixed(0)}% confidence
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDismiss(sug.id)}
                  className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5 mr-1" />
                  Dismiss
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={approvingId === sug.id}
                  onClick={() => handleApprove(sug)}
                  className="h-8 px-3 text-xs bg-forest hover:bg-forest/90 text-white gap-1.5"
                >
                  <Check className="size-3.5" />
                  {approvingId === sug.id ? 'Creating...' : 'Approve & Schedule Reminder'}
                </Button>
              </div>
            </div>
          );
        })
      )}

      <DialogFooter className="pt-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          className="text-xs border-border"
        >
          Close
        </Button>
      </DialogFooter>
    </div>
  );
}

export function AISuggestionsDialog({
  open,
  onOpenChange,
  onApproved,
}: AISuggestionsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto bg-card border-border text-foreground">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Badge variant="forest" size="sm" className="text-[10px] gap-1">
              <Sparkles className="size-3" />
              INTELLIGENCE AGENT
            </Badge>
            <span className="text-xs text-muted-foreground uppercase tracking-wider">
              Approval Required
            </span>
          </div>
          <DialogTitle className="font-serif text-2xl font-normal text-foreground">
            AI-Detected Reminders &amp; Milestones
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Lifekeeper scanned your approved documents, subscriptions, bills, and warranties for unreminded deadlines. Reminders are only created with your explicit approval.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <AISuggestionsContent
            onApproved={onApproved}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
