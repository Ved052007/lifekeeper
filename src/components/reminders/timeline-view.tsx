'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Clock,
  CheckCircle2,
  Calendar,
  FileText,
  Repeat,
  Sparkles,
} from 'lucide-react';
import {
  ReminderItem,
  CATEGORY_BADGE_STYLE,
  PRIORITY_BADGE_STYLE,
  formatUrgencyText,
} from './types';

interface TimelineViewProps {
  items: ReminderItem[];
  onSelectReminder: (item: ReminderItem) => void;
  onComplete: (item: ReminderItem) => void;
  onSnooze: (item: ReminderItem) => void;
}

interface TimelineSection {
  title: string;
  badgeStyle: string;
  items: ReminderItem[];
}

export function TimelineView({
  items,
  onSelectReminder,
  onComplete,
  onSnooze,
}: TimelineViewProps) {
  // Partition items into chronological sections
  const sections: TimelineSection[] = React.useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];

    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];

    const in7Days = new Date(now);
    in7Days.setDate(in7Days.getDate() + 7);

    const in30Days = new Date(now);
    in30Days.setDate(in30Days.getDate() + 30);

    const overdueList: ReminderItem[] = [];
    const todayList: ReminderItem[] = [];
    const tomorrowList: ReminderItem[] = [];
    const thisWeekList: ReminderItem[] = [];
    const nextMonthList: ReminderItem[] = [];
    const futureList: ReminderItem[] = [];
    const completedList: ReminderItem[] = [];

    // Sort chronologically ascending
    const sorted = [...items].sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

    for (const item of sorted) {
      if (item.status === 'COMPLETED' || item.status === 'DISMISSED') {
        completedList.push(item);
        continue;
      }

      const due = new Date(item.dueDate);
      const dateStr = due.toISOString().split('T')[0];

      if (due < now && dateStr !== todayStr) {
        overdueList.push(item);
      } else if (dateStr === todayStr) {
        todayList.push(item);
      } else if (dateStr === tomorrowStr) {
        tomorrowList.push(item);
      } else if (due <= in7Days) {
        thisWeekList.push(item);
      } else if (due <= in30Days) {
        nextMonthList.push(item);
      } else {
        futureList.push(item);
      }
    }

    const sec: TimelineSection[] = [];
    if (overdueList.length > 0) {
      sec.push({
        title: 'Overdue Deadlines',
        badgeStyle: 'bg-red-100 text-red-900 border-red-300',
        items: overdueList,
      });
    }
    if (todayList.length > 0) {
      sec.push({
        title: 'Due Today',
        badgeStyle: 'bg-amber-100 text-amber-900 border-amber-300',
        items: todayList,
      });
    }
    if (tomorrowList.length > 0) {
      sec.push({
        title: 'Due Tomorrow',
        badgeStyle: 'bg-sky-100 text-sky-900 border-sky-300',
        items: tomorrowList,
      });
    }
    if (thisWeekList.length > 0) {
      sec.push({
        title: 'Later This Week (Next 7 Days)',
        badgeStyle: 'bg-emerald-100 text-emerald-900 border-emerald-300',
        items: thisWeekList,
      });
    }
    if (nextMonthList.length > 0) {
      sec.push({
        title: 'Upcoming in 30 Days',
        badgeStyle: 'bg-sage text-forest border-forest/20',
        items: nextMonthList,
      });
    }
    if (futureList.length > 0) {
      sec.push({
        title: 'Future Horizons',
        badgeStyle: 'bg-stone-100 text-stone-700 border-stone-200',
        items: futureList,
      });
    }
    if (completedList.length > 0) {
      sec.push({
        title: 'Completed Milestones',
        badgeStyle: 'bg-stone-100 text-stone-500 border-stone-200',
        items: completedList,
      });
    }

    return sec;
  }, [items]);

  if (sections.length === 0) {
    return (
      <div className="p-12 text-center text-muted-foreground border border-dashed border-border rounded-lg bg-muted/50">
        <Calendar className="size-8 mx-auto text-forest opacity-70 mb-2" />
        <p className="text-xs">No timeline records match the current filters.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 pl-3 sm:pl-6 relative before:absolute before:left-3 sm:before:left-6 before:top-4 before:bottom-4 before:w-[2px] before:bg-border">
      {sections.map((section) => (
        <div key={section.title} className="space-y-3 relative">
          {/* Section Header */}
          <div className="flex items-center gap-2 pl-4">
            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${section.badgeStyle}`}>
              {section.title} ({section.items.length})
            </span>
          </div>

          {/* Section Items */}
          <div className="space-y-3 pl-4">
            {section.items.map((item) => {
              const catStyle = CATEGORY_BADGE_STYLE[item.category] || CATEGORY_BADGE_STYLE.CUSTOM;
              const prioStyle = PRIORITY_BADGE_STYLE[item.priority] || PRIORITY_BADGE_STYLE.MEDIUM;
              const formattedDate = new Date(item.dueDate).toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              });

              return (
                <div
                  key={item.id}
                  className="group relative p-4 rounded-lg border border-border bg-card hover:border-forest/40 transition-colors"
                >
                  {/* Timeline node circle */}
                  <span
                    className={`absolute -left-[23px] sm:-left-[23px] top-5 size-3.5 rounded-full border-2 border-white shadow-sm ${
                      item.isOverdue
                        ? 'bg-red-500'
                        : item.status === 'COMPLETED'
                        ? 'bg-stone-400'
                        : 'bg-forest'
                    }`}
                  />

                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div
                      className="min-w-0 flex-1 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded border ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}
                        >
                          {catStyle.label}
                        </span>
                        <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded border ${prioStyle}`}>
                          {item.priority}
                        </span>
                        {item.isRecurring && (
                          <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                            <Repeat className="size-3 text-forest" />
                            {item.recurrenceRule}
                          </span>
                        )}
                        {item.aiSuggested && (
                          <Badge variant="outline" size="sm" className="text-[9px] gap-1 text-forest">
                            <Sparkles className="size-2.5" />
                            AI
                          </Badge>
                        )}
                      </div>

                      <h4 className="text-sm font-semibold text-foreground group-hover:text-forest transition-colors">
                        <button type="button" className="text-left hover:underline" onClick={() => onSelectReminder(item)}>{item.title}</button>
                      </h4>

                      {item.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {item.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground pt-1">
                        <span className="flex items-center gap-1">
                          <Calendar className="size-3.5 text-forest" />
                          <span>{formattedDate}</span>
                        </span>
                        <span className={`font-medium ${item.isOverdue ? 'text-red-600' : 'text-forest'}`}>
                          {formatUrgencyText(item)}
                        </span>
                        {item.document && (
                          <span className="flex items-center gap-1 text-muted-foreground truncate max-w-[200px]">
                            <FileText className="size-3" />
                            {item.document.name}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                      {item.status !== 'COMPLETED' && (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => onSnooze(item)}
                            className="h-8 px-2.5 text-xs border-border"
                          >
                            <Clock className="size-3.5 mr-1" />
                            Snooze
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => onComplete(item)}
                            className="h-8 px-3 text-xs bg-primary hover:bg-primary/90 text-primary-foreground"
                          >
                            <CheckCircle2 className="size-3.5 mr-1" />
                            Complete
                          </Button>
                        </>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onSelectReminder(item)}
                        className="h-8 px-2 text-xs text-muted-foreground"
                      >
                        Inspect
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
