// Date inputs are persisted as midnight UTC. The schema has no separate
// all-day flag. Preserve instant comparisons for non-midnight timestamps.
const DAY = 86_400_000;

const zones = new Map<string, Intl.DateTimeFormat>();

// Calendar labels keep the stored date. Instants use the viewer's local date.
export function calendarDay(instant: Date, timeZone?: string | null): Date {
  if (timeZone && timeZone !== 'UTC') {
    try {
      let format = zones.get(timeZone);
      if (!format) {
        format = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
        if (zones.size >= 128) zones.clear();
        zones.set(timeZone, format);
      }
      const parts = Object.fromEntries(format.formatToParts(instant).map(p => [p.type, p.value]));
      return new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day));
    } catch (error) {
      // Older profiles can have an invalid zone. Use the same fallback as a missing zone.
      if (!(error instanceof RangeError)) throw error;
    }
  }
  return new Date(Math.floor(instant.getTime() / DAY) * DAY);
}

export function deadlineLabel(due: Date, timeZone?: string | null) {
  return due.getTime() % DAY === 0 ? due : calendarDay(due, timeZone);
}

export function daysToDeadline(due: Date, now: Date, timeZone?: string | null): number {
  const label = deadlineLabel(due, timeZone);
  return (label.getTime() - calendarDay(now, timeZone).getTime()) / DAY;
}

export function alertReached(alert: Date, now: Date, timeZone?: string | null): boolean {
  return alert.getTime() % DAY === 0 ? alert <= calendarDay(now, timeZone) : alert <= now;
}

export function deadlinePassed(due: Date, now: Date, timeZone?: string | null): boolean {
  return due.getTime() % DAY === 0 ? due < calendarDay(now, timeZone) : due < now;
}

export function deadlineFilter(now: Date, overdue: boolean, timeZone?: string | null) {
  const today = calendarDay(now, timeZone);
  const utc = calendarDay(now);
  // Only midnight markers between the local day and UTC need special handling.
  if (today < utc) {
    const labels = [today, utc];
    return overdue
      ? { dueDate: { lt: now, notIn: labels } }
      : { OR: [{ dueDate: { in: labels } }, { dueDate: { gte: now } }] };
  }
  if (today > utc) return { dueDate: overdue ? { lt: now } : { gte: now } };
  return overdue
    ? { dueDate: { lt: now, not: today } }
    : { OR: [{ dueDate: today }, { dueDate: { gte: now } }] };
}
