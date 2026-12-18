// Dates picked in <input type="date"> are stored as UTC midnight, so they
// are always formatted in UTC; otherwise users west of UTC would see the
// previous day.

export function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** "2026-03-04T00:00:00.000Z" -> "2026-03-04" for <input type="date">. */
export const toInputDate = (value) => (value ? new Date(value).toISOString().slice(0, 10) : '');

/** Today's date in the user's own calendar, as "YYYY-MM-DD". */
export function todayInput(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days from today to the given date (negative = in the past). */
export function daysUntil(value, now = new Date()) {
  if (!value) return null;
  const target = Date.parse(toInputDate(value));
  const today = Date.parse(todayInput(now));
  return Math.round((target - today) / DAY_MS);
}

/**
 * Describes a follow-up date relative to today, for badges.
 * Returns null when there is nothing to show.
 */
export function followUpInfo(value, now = new Date()) {
  const days = daysUntil(value, now);
  if (days === null) return null;
  if (days < 0) return { tone: 'overdue', label: `Follow-up overdue by ${-days} day${days === -1 ? '' : 's'}` };
  if (days === 0) return { tone: 'today', label: 'Follow up today' };
  if (days === 1) return { tone: 'soon', label: 'Follow up tomorrow' };
  if (days <= 7) return { tone: 'soon', label: `Follow up in ${days} days` };
  return { tone: 'later', label: `Follow up ${formatDate(value)}` };
}
