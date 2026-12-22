'use client';

import { deadlineLabel } from '@/lib/reminders/calendar';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { invalidateRecordProjections } from '@/lib/queries/record-projections';

import * as React from 'react';
import { useAuth } from '@clerk/nextjs';
import { useSearchParams } from 'next/navigation';
import { useLinkedRecord } from '@/components/life-graph/use-linked-record';
import {
  BellRing,
  Plus,
  Search,
  Sparkles,
  Settings,
  Calendar,
  Clock,
  CheckCircle2,
  RotateCcw,
  Repeat,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import {
  ReminderItem,
  TimelineViewMode,
  CATEGORY_BADGE_STYLE,
  PRIORITY_BADGE_STYLE,
  STATUS_BADGE_STYLE,
  formatUrgencyText,
  isClosedReminder,
} from './types';
import { CreateEditReminderDialog } from './create-edit-reminder-dialog';
import { SnoozeReminderDialog } from './snooze-reminder-dialog';
import { AISuggestionsDialog } from './ai-suggestions-dialog';
import { NotificationPreferencesDialog } from './notification-preferences-dialog';
import { ReminderDetailDrawer } from './reminder-detail-drawer';
import { CalendarView } from './calendar-view';
import { TimelineView } from './timeline-view';
import type { RecordsSummaryData } from '@/components/records/types';

interface RemindersDashboardProps {
  summary: RecordsSummaryData;
  onRefreshSummary: () => void;
}

export function RemindersDashboard({
  summary,
  onRefreshSummary,
}: RemindersDashboardProps) {
  const cache = useQueryClient();
  const { isLoaded: isAuthLoaded, userId, orgId } = useAuth();
  // View states
  const [viewMode, setViewMode] = React.useState<TimelineViewMode>('upcoming');
  const [emailAvailable, setEmailAvailable] = React.useState(false);
  const [items, setItems] = React.useState<ReminderItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Filters & search
  const [searchInput, setSearchInput] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState('ALL');
  const [priorityFilter, setPriorityFilter] = React.useState('ALL');
  const [page, setPage] = React.useState(1);
  const [total, setTotal] = React.useState(0);
  const [timeZone, setTimeZone] = React.useState<string | null>(null);
  const pending = React.useRef<AbortController | null>(null);
  const cancelLoad = React.useCallback(() => pending.current?.abort(), []);
  const [totalPages, setTotalPages] = React.useState(1);

  // Stats
  const [counts, setCounts] = React.useState({
    total: 0,
    upcoming: 0,
    overdue: 0,
    completed: 0,
    dueThisWeek: 0,
  });

  // Dialog states
  const [createOpen, setCreateOpen] = React.useState(false);
  const [initialDueDate, setInitialDueDate] = React.useState<string>();
  const [editingReminder, setEditingReminder] = React.useState<ReminderItem | null>(null);
  const [snoozeReminder, setSnoozeReminder] = React.useState<ReminderItem | null>(null);
  const [selectedReminder, setSelectedReminder] = React.useState<ReminderItem | null>(null);
  const searchParams = useSearchParams();
  const linkedReminderId = searchParams.get('record') || searchParams.get('id');
  const closeLinkedRecord = useLinkedRecord('/api/v1/reminders', linkedReminderId, setSelectedReminder);
  function closeDetails() {
    closeLinkedRecord();
    // Assistant and notification links use id rather than the shared record parameter.
    const url = new URL(window.location.href);
    if (url.searchParams.has('id')) {
      url.searchParams.delete('id');
      window.history.replaceState(null, '', url);
    }
  }

  function createReminderOn(date?: string) {
    setInitialDueDate(date);
    setEditingReminder(null);
    setCreateOpen(true);
  }

  const [suggestionsOpen, setSuggestionsOpen] = React.useState(false);
  const [preferencesOpen, setPreferencesOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<ReminderItem | null>(null);
  const [dismissTarget, setDismissTarget] = React.useState<ReminderItem | null>(null);


  // Debounce search
  React.useEffect(() => {
    if (search === searchInput) return;
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput, search]);

  // Load reminders
  const fetchReminders = React.useCallback(async () => {
    if (!isAuthLoaded) return;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    const { signal } = controller;
    if (!userId) {
      setItems([]);
      setTotal(0);
      setTotalPages(1);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const qs = new URLSearchParams({
        page: String(page),
        limit: '50',
        view: viewMode === 'timeline' || viewMode === 'calendar' ? 'all' : viewMode,
        sortBy: 'dueDate',
        sortOrder: 'asc',
        ...(search ? { search } : {}),
        ...(categoryFilter !== 'ALL' ? { category: categoryFilter } : {}),
        ...(priorityFilter !== 'ALL' ? { priority: priorityFilter } : {}),
      });

      const res = await fetch(`/api/v1/reminders?${qs.toString()}`, { signal });
      if (signal.aborted) return;
      if (!res.ok) {
        if (res.status === 401) {
          setItems([]);
          return;
        }
        throw new Error('Failed to load reminders');
      }

      const data = await res.json();
      if (signal.aborted) return;
      if (data.pagination?.totalPages && page > data.pagination.totalPages) {
        setPage(data.pagination.totalPages);
        return;
      }
      setTimeZone(data.timeZone ?? null);
      setEmailAvailable(data.emailAvailable === true);
      setItems(data.items || []);
      setTotal(data.pagination?.total || 0);
      setTotalPages(data.pagination?.totalPages || 1);
      if (data.counts) {
        setCounts(data.counts);
      }
    } catch (err) {
      if (signal.aborted) return;
      setItems([]);
      setTotalPages(1);
      setError(err instanceof Error ? err.message : 'Failed to fetch reminders');
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [isAuthLoaded, userId, page, viewMode, search, categoryFilter, priorityFilter]);

  // A change of reminder page does not change the suggestion inventory.
  const suggestionQuery = useQuery({
    queryKey: ['reminder-suggestion-count', userId, orgId],
    enabled: Boolean(isAuthLoaded && userId),
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => {
      const res = await fetch('/api/v1/reminders/suggestions', { signal });
      if (!res.ok) throw new Error('Suggestion lookup unavailable');
      const data = await res.json();
      if (!Number.isInteger(data.count) || data.count < 0) throw new Error('Invalid suggestion count');
      return data.count as number;
    },
  });
  const suggestionCount = suggestionQuery.isError ? null : suggestionQuery.data ?? 0;

  React.useEffect(() => {
    if (!isAuthLoaded) return;
    let cancelled = false;
    const run = async () => {
      if (!userId) {
        await Promise.resolve();
        if (cancelled) return;
        setItems([]);
        setTotal(0);
        setTotalPages(1);
        setLoading(false);
        return;
      }
      await fetchReminders();
    };
    void run();
    return () => {
      cancelled = true;
      cancelLoad();
    };
  }, [isAuthLoaded, userId, fetchReminders, cancelLoad]);


  const handleRefreshAll = () => {
    void fetchReminders();
    void suggestionQuery.refetch();
    onRefreshSummary();
    void invalidateRecordProjections(cache);
  };

  const handleComplete = async (item: ReminderItem) => {
    try {
      const res = await fetch(`/api/v1/reminders/${item.id}/complete`, { method: 'POST' });
      if (!res.ok) throw new Error('Failed to complete reminder');
      handleRefreshAll();
      if (selectedReminder?.id === item.id) setSelectedReminder(null);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error completing reminder');
    }
  };

  const handleDismiss = async () => {
    if (!dismissTarget) return;
    try {
      const res = await fetch(`/api/v1/reminders/${dismissTarget.id}/dismiss`, { method: 'POST' });
      if (!res.ok) throw new Error('Failed to dismiss reminder');
      setDismissTarget(null);
      if (selectedReminder?.id === dismissTarget.id) setSelectedReminder(null);
      handleRefreshAll();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error dismissing reminder');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`/api/v1/reminders/${deleteTarget.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete reminder');
      setDeleteTarget(null);
      if (selectedReminder?.id === deleteTarget.id) setSelectedReminder(null);
      handleRefreshAll();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error deleting reminder');
    }
  };

  const handleReopen = async (item: ReminderItem) => {
    try {
      const res = await fetch(`/api/v1/reminders/${item.id}/reopen`, { method: 'POST' });
      if (!res.ok) throw new Error('Failed to reopen reminder');
      handleRefreshAll();
      if (selectedReminder?.id === item.id) setSelectedReminder(null);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error reopening reminder');
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="archive-page-heading">
        <div>
          <h1 className="font-serif text-3xl font-normal text-foreground">
            Reminders &amp; Timeline
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Track renewals, payments and deadlines from your records.
          </p>
        </div>

        {/* Header Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {suggestionCount === null && (
            <Button variant="outline" size="sm" onClick={() => void suggestionQuery.refetch()}>
              Suggestions unavailable · Retry
            </Button>
          )}
          {suggestionCount !== null && suggestionCount > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSuggestionsOpen(true)}
              className="gap-1.5 h-9 text-xs bg-sage/30 border-forest/30 text-forest hover:bg-sage/60"
            >
              <Sparkles className="size-3.5" />
              <span>AI Suggestions</span>
              <span className="ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-forest text-forest-foreground tabular-nums">
                {suggestionCount}
              </span>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPreferencesOpen(true)}
            className="gap-1.5 h-9 text-xs bg-card border-border hover:bg-muted"
          >
            <Settings className="size-3.5 text-muted-foreground" />
            <span>Preferences</span>
          </Button>

          <Button
            type="button"
            variant="forest"
            size="sm"
            onClick={() => createReminderOn()}
            className="gap-1.5 h-9 text-xs shadow-subtle"
          >
            <Plus className="size-3.5" />
            <span>New Reminder</span>
          </Button>
        </div>
      </div>

      <dl className="archive-ledger grid-cols-2 sm:grid-cols-4">
        {[
          ["Upcoming", counts.upcoming],
          ["Overdue", counts.overdue],
          ["Due this week", counts.dueThisWeek],
          ["Completed", counts.completed],
        ].map(([label, value]) => (
          <div key={label} className="space-y-2 px-4 py-3">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="font-serif text-2xl tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {/* View Mode Tabs (5 Views: Upcoming, Overdue, Completed, Calendar, Chronological Timeline) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex max-w-full flex-wrap items-center gap-1">
          <button
            type="button"
            aria-pressed={viewMode === 'upcoming'}
            onClick={() => {
              setViewMode('upcoming');
              setPage(1);
            }}
            className={`min-h-10 border-b-2 border-transparent px-3 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'upcoming'
                ? 'border-primary text-primary font-semibold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Upcoming
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'overdue'}
            onClick={() => {
              setViewMode('overdue');
              setPage(1);
            }}
            className={`min-h-10 border-b-2 border-transparent px-3 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'overdue'
                ? 'bg-card text-destructive font-semibold shadow-subtle'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Overdue {counts.overdue > 0 && `(${counts.overdue})`}
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'completed'}
            onClick={() => {
              setViewMode('completed');
              setPage(1);
            }}
            className={`min-h-10 border-b-2 border-transparent px-3 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'completed'
                ? 'border-primary text-primary font-semibold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Completed
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'calendar'}
            onClick={() => {
              setViewMode('calendar');
              setPage(1);
            }}
            className={`min-h-10 border-b-2 border-transparent px-3 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'calendar'
                ? 'border-primary text-primary font-semibold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Calendar
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'timeline'}
            onClick={() => {
              setViewMode('timeline');
              setPage(1);
            }}
            className={`min-h-10 border-b-2 border-transparent px-3 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'timeline'
                ? 'border-primary text-primary font-semibold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Timeline
          </button>
        </div>

        {/* Quick Filter & Search Bar */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Search */}
          <div className="relative">
            <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label="Search reminders" placeholder="Search reminders"
              className="pl-8 h-9 text-xs w-44 sm:w-56 bg-card border-border"
            />
          </div>

          {/* Category Filter (7 Categories) */}
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by category"
            className="lifekeeper-select"
          >
            <option value="ALL">All Categories</option>
            <option value="PAYMENTS">Payments</option>
            <option value="RENEWALS">Renewals</option>
            <option value="WARRANTY_EXPIRATIONS">Warranties</option>
            <option value="DOCUMENT_EXPIRATIONS">Document Expirations</option>
            <option value="APPOINTMENTS">Appointments</option>
            <option value="PERSONAL_EVENTS">Personal Events</option>
            <option value="CUSTOM">Custom</option>
          </select>

          {/* Priority Filter */}
          <select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by priority"
            className="lifekeeper-select"
          >
            <option value="ALL">All Priorities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
        </div>
      </div>

      {totalPages > 1 && (
        <nav aria-label="Reminder pages" className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <Button variant="outline" size="sm" disabled={loading || page <= 1}
            onClick={() => setPage(page - 1)}>Previous page</Button>
          <span role="status">{loading ? 'Loading reminders…' :
            `Showing ${(page - 1) * 50 + 1}–${(page - 1) * 50 + items.length} of ${total} reminders`}</span>
          <Button variant="outline" size="sm" disabled={loading || page >= totalPages}
            onClick={() => setPage(page + 1)}>Next page</Button>
        </nav>
      )}

      {/* Main Content Area */}
      {viewMode === 'calendar' ? (
        <CalendarView
          timeZone={timeZone}
          items={items}
          onSelectReminder={(r) => setSelectedReminder(r)}
          onCreateOnDate={createReminderOn}
          onComplete={handleComplete}
          onSnooze={(r) => setSnoozeReminder(r)}
        />
      ) : viewMode === 'timeline' ? (
        <TimelineView
          timeZone={timeZone}
          items={items}
          onSelectReminder={(r) => setSelectedReminder(r)}
          onComplete={handleComplete}
          onSnooze={(r) => setSnoozeReminder(r)}
        />
      ) : (
        /* Upcoming / Overdue / Completed Standard Cards & Table View */
        <div className="space-y-3">
          {loading ? (
            <div className="py-16 text-center text-xs text-muted-foreground">
              Loading reminders &amp; milestones...
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={BellRing}
              title={
                viewMode === 'overdue'
                  ? 'No overdue deadlines'
                  : viewMode === 'completed'
                  ? 'No completed milestones yet'
                  : 'No upcoming reminders found'
              }
              description={
                viewMode === 'overdue'
                  ? 'All your personal records, warranties, and subscriptions are up to date!'
                  : 'Schedule your first payment deadline, policy renewal, or warranty milestone.'
              }
              actionLabel="Create Reminder"
              onAction={() => createReminderOn()}
            />
          ) : (
            <div className="space-y-2.5">
              {items.map((item) => {
                const catStyle = CATEGORY_BADGE_STYLE[item.category] || CATEGORY_BADGE_STYLE.CUSTOM;
                const prioStyle = PRIORITY_BADGE_STYLE[item.priority] || PRIORITY_BADGE_STYLE.MEDIUM;
                const statusStyle = STATUS_BADGE_STYLE[item.status] || STATUS_BADGE_STYLE.UPCOMING;

                const formattedDate = deadlineLabel(new Date(item.dueDate), timeZone).toLocaleDateString('en-US', {
                  timeZone: 'UTC',
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                });

                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-xl border bg-card shadow-subtle hover:border-forest/40 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      item.isOverdue ? 'border-destructive/40 bg-destructive/5' : 'border-border'
                    }`}
                  >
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
                        <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded border ${statusStyle}`}>
                          {item.status}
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
                            AI Suggested
                          </Badge>
                        )}
                      </div>

                      <h3 className="text-sm font-semibold text-foreground hover:text-forest transition-colors">
                        <button type="button" className="text-left hover:underline" onClick={() => setSelectedReminder(item)}>{item.title}</button>
                      </h3>

                      {item.description && (
                        <p className="text-xs text-muted-foreground line-clamp-1">
                          {item.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground pt-0.5">
                        <span className="flex items-center gap-1">
                          <Calendar className="size-3 text-forest" />
                          <span>{formattedDate}</span>
                        </span>
                        <span className={`font-medium ${item.isOverdue ? 'text-red-600 font-semibold' : 'text-forest'}`}>
                          {formatUrgencyText(item)}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          ({item.reminderLeadDays}d notice)
                        </span>
                        {item.document && (
                          <span className="text-muted-foreground truncate max-w-[180px]">
                            &bull; {item.document.name}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Quick Action Buttons */}
                    <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                      {!isClosedReminder(item) && (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setSnoozeReminder(item)}
                            className="h-8 px-2.5 text-xs border-border"
                          >
                            <Clock className="size-3.5 mr-1" />
                            Snooze
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleComplete(item)}
                            className="h-8 px-3 text-xs bg-primary hover:bg-primary/90 text-primary-foreground"
                          >
                            <CheckCircle2 className="size-3.5 mr-1" />
                            Complete
                          </Button>
                        </>
                      )}

                      {isClosedReminder(item) && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleReopen(item)}
                          className="h-8 px-2.5 text-xs border-border"
                        >
                          <RotateCcw className="size-3.5 mr-1" />
                          Reopen
                        </Button>
                      )}

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedReminder(item)}
                        className="h-8 px-2 text-xs text-muted-foreground"
                      >
                        Inspect
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Dialogs & Slide-overs */}
      <CreateEditReminderDialog
        timeZone={timeZone}
        open={createOpen}
        onOpenChange={setCreateOpen}
        reminder={editingReminder}
        initialDueDate={initialDueDate}
        emailAvailable={emailAvailable}
        vaultDocuments={summary.vaultDocuments}
        linkOptions={summary.linkOptions}
        onSaved={handleRefreshAll}
      />

      <SnoozeReminderDialog
        open={Boolean(snoozeReminder)}
        onOpenChange={(op) => !op && setSnoozeReminder(null)}
        reminder={snoozeReminder}
        onSnoozed={handleRefreshAll}
      />

      <AISuggestionsDialog
        open={suggestionsOpen}
        onOpenChange={setSuggestionsOpen}
        onApproved={handleRefreshAll}
      />

      <NotificationPreferencesDialog
        open={preferencesOpen}
        onOpenChange={setPreferencesOpen}
      />

      <ReminderDetailDrawer
        timeZone={timeZone}
        open={Boolean(selectedReminder)}
        onOpenChange={(op) => !op && closeDetails()}
        reminder={selectedReminder}
        onEdit={(r) => {
          setSelectedReminder(null);
          setEditingReminder(r);
          setCreateOpen(true);
        }}
        onSnooze={(r) => {
          setSelectedReminder(null);
          setSnoozeReminder(r);
        }}
        onComplete={handleComplete}
        onDismiss={(r) => {
          setDismissTarget(r);
        }}
        onDelete={(r) => {
          setDeleteTarget(r);
        }}
        onReopen={handleReopen}
      />

      {/* Delete Confirmation */}
      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(op) => !op && setDeleteTarget(null)}
        title="Delete Reminder"
        description={`Are you sure you want to permanently delete the reminder "${deleteTarget?.title}"? This cannot be undone.`}
        confirmLabel="Delete Reminder"
        variant="destructive"
        onConfirm={handleDelete}
      />

      {/* Dismiss Confirmation */}
      <ConfirmationDialog
        open={Boolean(dismissTarget)}
        onOpenChange={(op) => !op && setDismissTarget(null)}
        title="Dismiss Reminder"
        description={`Dismiss reminder "${dismissTarget?.title}"? You will not receive further scheduled alerts for this milestone.`}
        confirmLabel="Dismiss Reminder"
        onConfirm={handleDismiss}
      />
    </div>
  );
}
