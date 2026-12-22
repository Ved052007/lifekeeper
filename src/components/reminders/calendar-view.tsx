'use client';

import { calendarDay, deadlineLabel } from '@/lib/reminders/calendar';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import {
  ReminderItem,
  CATEGORY_BADGE_STYLE,
  isClosedReminder,
} from './types';

interface CalendarViewProps {
  items: ReminderItem[];
  timeZone?: string | null;
  onSelectReminder: (item: ReminderItem) => void;
  onCreateOnDate?: (dateStr: string) => void;
  onComplete: (item: ReminderItem) => void;
  onSnooze: (item: ReminderItem) => void;
}

export function CalendarView({
  items,
  timeZone,
  onSelectReminder,
  onCreateOnDate,
  onComplete,
  onSnooze,
}: CalendarViewProps) {
  const [selectedMonth, setCurrentDate] = React.useState<Date | null>(null);
  const today = calendarDay(new Date(), timeZone);
  const currentDate = selectedMonth ?? today;
  const [selectedDayStr, setSelectedDayStr] = React.useState<string | null>(null);

  const year = currentDate.getUTCFullYear();
  const month = currentDate.getUTCMonth();

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  // Compute calendar days
  const firstDayOfMonth = new Date(year, month, 1);
  const startingDayOfWeek = firstDayOfMonth.getDay(); // 0 = Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const prevMonthDays = new Date(year, month, 0).getDate();

  const handlePrevMonth = () => {
    setCurrentDate(new Date(Date.UTC(year, month - 1, 1)));
    setSelectedDayStr(null);
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(Date.UTC(year, month + 1, 1)));
    setSelectedDayStr(null);
  };

  const handleToday = () => {
    setCurrentDate(null);
    setSelectedDayStr(today.toISOString().split('T')[0]);
  };

  // Group items by YYYY-MM-DD
  const remindersByDate = React.useMemo(() => {
    const map = new Map<string, ReminderItem[]>();
    for (const item of items) {
      const dateKey = item.dueDate ? deadlineLabel(new Date(item.dueDate), timeZone).toISOString().slice(0, 10) : '';
      if (!dateKey) continue;
      const list = map.get(dateKey) || [];
      list.push(item);
      map.set(dateKey, list);
    }
    return map;
  }, [items, timeZone]);

  const todayStr = today.toISOString().split('T')[0];

  const selectedDayReminders = selectedDayStr ? remindersByDate.get(selectedDayStr) || [] : [];

  return (
    <div className="space-y-4">
      {/* Calendar Navigation Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-card rounded-lg border border-border shadow-none">
        <div className="flex items-center gap-2">
          <CalendarIcon className="size-5 text-forest" />
          <h2 className="font-serif text-2xl font-normal text-foreground">
            {monthNames[month]} {year}
          </h2>
        </div>

        <div className="flex items-center gap-1.5 self-start sm:self-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handlePrevMonth}
            className="h-8 w-8 p-0 border-border"
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleToday}
            className="h-8 px-2.5 text-xs border-border"
          >
            Today
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleNextMonth}
            className="h-8 w-8 p-0 border-border"
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="bg-card rounded-lg border border-border overflow-hidden shadow-none">
        {/* Days of week */}
        <div className="grid grid-cols-7 border-b border-border bg-muted text-center py-2.5 text-xs font-medium text-muted-foreground">
          <div>Sun</div>
          <div>Mon</div>
          <div>Tue</div>
          <div>Wed</div>
          <div>Thu</div>
          <div>Fri</div>
          <div>Sat</div>
        </div>

        {/* Days cells */}
        <div className="grid grid-cols-7 auto-rows-[60px] sm:auto-rows-[110px] divide-x divide-y divide-border">
          {/* Previous month filler */}
          {Array.from({ length: startingDayOfWeek }).map((_, idx) => {
            const dayNum = prevMonthDays - startingDayOfWeek + idx + 1;
            return (
              <div key={`prev-${idx}`} className="p-1.5 bg-muted/40 text-muted-foreground text-xs">
                <span>{dayNum}</span>
              </div>
            );
          })}

          {/* Current month days */}
          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const dayNum = idx + 1;
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
            const dayReminders = remindersByDate.get(dateStr) || [];
            const isToday = dateStr === todayStr;
            const isSelected = dateStr === selectedDayStr;

            return (
              <div
                key={dateStr}
                className={`min-w-0 p-0.5 sm:p-1.5 transition-colors flex flex-col hover:bg-sage/15 ${
                  isSelected ? 'bg-sage/25 ring-2 ring-forest inset-0' : isToday ? 'bg-sage/20' : 'bg-card'
                }`}
              >
                <button
                  type="button"
                  aria-label={`${new Date(year, month, dayNum).toLocaleDateString(undefined, { dateStyle: 'long' })}, ${dayReminders.length} reminders`}
                  aria-pressed={isSelected}
                  aria-current={isToday ? 'date' : undefined}
                  className="flex min-h-11 w-full flex-wrap items-center justify-center rounded-md sm:min-h-7 sm:justify-between"
                  onClick={() => setSelectedDayStr(dateStr)}
                >
                  <span
                    className={`inline-flex items-center justify-center size-6 rounded-full text-xs ${
                      isToday
                        ? 'bg-primary text-primary-foreground font-semibold'
                        : isSelected
                        ? 'font-bold text-forest'
                        : 'text-foreground'
                    }`}
                  >
                    {dayNum}
                  </span>
                  {dayReminders.length > 0 && (
                    <span className="text-[10px] font-medium text-muted-foreground font-mono">
                      {dayReminders.length}
                    </span>
                  )}
                </button>

                {/* Day Reminders Stack */}
                <div className="mt-1 hidden max-h-[70px] space-y-1 overflow-hidden sm:block">
                  {dayReminders.slice(0, 2).map((item) => {
                    const catStyle = CATEGORY_BADGE_STYLE[item.category] || CATEGORY_BADGE_STYLE.CUSTOM;
                    const isOverdue = item.isOverdue;

                    return (
                      <button type="button" key={item.id} onClick={() => onSelectReminder(item)}
                        className={`text-[10px] px-1.5 py-0.5 rounded truncate font-medium border flex items-center gap-1 ${
                          isOverdue
                            ? 'bg-red-50 text-red-800 border-red-200'
                            : isClosedReminder(item)
                            ? 'bg-stone-100 text-stone-500 line-through border-stone-200'
                            : `${catStyle.bg} ${catStyle.text} ${catStyle.border}`
                        }`}
                        title={item.title}
                      >
                        <span className="truncate">{item.title}</span>
                      </button>
                    );
                  })}
                  {dayReminders.length > 2 && (
                    <div className="text-[9px] text-muted-foreground pl-1">
                      +{dayReminders.length - 2} more
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Day Drawer / Detail Panel */}
      {selectedDayStr && (
        <div className="p-4 bg-card rounded-lg border border-border shadow-none space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarIcon className="size-4 text-forest" />
              <h3 className="text-sm font-semibold text-foreground">
                Deadlines for{' '}
                {new Date(selectedDayStr + 'T00:00:00').toLocaleDateString('en-US', {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </h3>
            </div>
            {onCreateOnDate && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onCreateOnDate(selectedDayStr)}
                className="h-7 text-xs gap-1 border-border"
              >
                <Plus className="size-3" />
                Add for this day
              </Button>
            )}
          </div>

          {selectedDayReminders.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2">
              No milestones or deadlines scheduled for this day.
            </p>
          ) : (
            <div className="space-y-2">
              {selectedDayReminders.map((item) => {
                const catStyle = CATEGORY_BADGE_STYLE[item.category] || CATEGORY_BADGE_STYLE.CUSTOM;
                return (
                  <div
                    key={item.id}
                    className="p-3 rounded-lg border border-border bg-muted/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div
                      className="cursor-pointer space-y-1"
                      onClick={() => onSelectReminder(item)}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded border ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}
                        >
                          {catStyle.label}
                        </span>
                        <h4 className="text-xs font-semibold text-foreground hover:text-forest">
                          {item.title}
                        </h4>
                      </div>
                      {item.description && (
                        <p className="text-[11px] text-muted-foreground line-clamp-1">
                          {item.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 self-end sm:self-auto">
                      {!isClosedReminder(item) && (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => onSnooze(item)}
                            className="h-7 px-2 text-xs border-border"
                          >
                            <Clock className="size-3 mr-1" />
                            Snooze
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => onComplete(item)}
                            className="h-7 px-2.5 text-xs bg-forest hover:bg-forest/90 text-white"
                          >
                            <CheckCircle2 className="size-3 mr-1" />
                            Complete
                          </Button>
                        </>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onSelectReminder(item)}
                        className="h-7 px-2 text-xs"
                      >
                        Details
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
