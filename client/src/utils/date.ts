const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function parseDate(value?: string | Date | null): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Date-only values arrive from the API as UTC midnight (e.g. 2025-08-01T00:00Z).
 * Anniversaries and countdowns are calendar days, so align those to local
 * midnight instead of 07:00 in UTC+7. Real timestamps are left untouched.
 */
function asCalendarDay(value: string | Date): Date | null {
  const parsed = parseDate(value);
  if (!parsed) return null;
  const isUtcMidnight =
    parsed.getUTCHours() === 0 && parsed.getUTCMinutes() === 0 && parsed.getUTCSeconds() === 0;
  if (!isUtcMidnight) return parsed;
  return new Date(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate());
}

export function formatDate(value?: string | Date | null, options: { withWeekday?: boolean } = {}): string {
  const date = value ? asCalendarDay(value) : null;
  if (!date) return '';
  const weekday = options.withWeekday ? `${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][date.getDay()]}, ` : '';
  return `${weekday}${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatShortDate(value?: string | Date | null): string {
  const date = value ? asCalendarDay(value) : null;
  if (!date) return '';
  return `${date.getDate()} ${MONTHS[date.getMonth()].slice(0, 3)} ${date.getFullYear()}`;
}

/** Value for <input type="date"> in the user's local timezone. */
export function toDateInputValue(value?: string | Date | null): string {
  const date = value ? asCalendarDay(value) : null;
  if (!date) return '';
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60 * 1000).toISOString().slice(0, 10);
}

export function formatMonthYear(value?: string | Date | null): string {
  const date = value ? asCalendarDay(value) : null;
  if (!date) return '';
  return `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export interface Duration {
  years: number;
  months: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalDays: number;
}

/** Calendar-accurate elapsed time between `start` and `now`. */
export function elapsedSince(start: string | Date, now: Date = new Date()): Duration {
  const from = asCalendarDay(start);
  if (!from) {
    return { years: 0, months: 0, days: 0, hours: 0, minutes: 0, seconds: 0, totalDays: 0 };
  }

  const totalMs = Math.max(0, now.getTime() - from.getTime());

  let years = now.getFullYear() - from.getFullYear();
  let months = now.getMonth() - from.getMonth();
  let days = now.getDate() - from.getDate();
  let hours = now.getHours() - from.getHours();
  let minutes = now.getMinutes() - from.getMinutes();
  let seconds = now.getSeconds() - from.getSeconds();

  if (seconds < 0) {
    seconds += 60;
    minutes -= 1;
  }
  if (minutes < 0) {
    minutes += 60;
    hours -= 1;
  }
  if (hours < 0) {
    hours += 24;
    days -= 1;
  }
  if (days < 0) {
    const daysInPreviousMonth = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    days += daysInPreviousMonth;
    months -= 1;
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }

  return {
    years: Math.max(0, years),
    months: Math.max(0, months),
    days: Math.max(0, days),
    hours,
    minutes,
    seconds,
    totalDays: Math.floor(totalMs / (1000 * 60 * 60 * 24)),
  };
}

/** Next yearly occurrence of a date (used for anniversaries and birthdays). */
export function nextAnnualOccurrence(date: string | Date, now: Date = new Date()): Date | null {
  const base = asCalendarDay(date);
  if (!base) return null;
  const next = new Date(base);
  next.setFullYear(now.getFullYear());
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  if (next < endOfToday) next.setFullYear(now.getFullYear() + 1);
  return next;
}

export function msUntil(target?: string | Date | null, now: Date = new Date()): number {
  const date = parseDate(target);
  if (!date) return 0;
  return Math.max(0, date.getTime() - now.getTime());
}

export function breakdownMs(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    totalSeconds,
  };
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** exponent;
  return `${value.toFixed(exponent === 0 ? 0 : 1)} ${units[exponent]}`;
}

export function plural(count: number, singular: string, pluralForm?: string): string {
  return `${count} ${count === 1 ? singular : pluralForm || `${singular}s`}`;
}

export function initials(first: string, second: string): string {
  const a = first?.trim()?.[0] ?? '';
  const b = second?.trim()?.[0] ?? '';
  return `${a}${b}`.toUpperCase() || '♥';
}
