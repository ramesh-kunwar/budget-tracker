/**
 * All period math happens on plain calendar dates (the user's local day,
 * matching `transactions.occurred_on`) — never on UTC timestamps.
 * Dates are ISO `YYYY-MM-DD` strings at the boundaries; internally we use
 * Date.UTC purely as a calendar calculator.
 */

export interface Period {
  /** inclusive */
  start: string;
  /** exclusive */
  end: string;
}

const DAY_MS = 86_400_000;

function toUtc(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function toIso(utc: number): string {
  return new Date(utc).toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  return toIso(toUtc(iso) + days * DAY_MS);
}

export function daysBetween(startIso: string, endIso: string): number {
  return Math.round((toUtc(endIso) - toUtc(startIso)) / DAY_MS);
}

/** Today as a calendar date in the user's timezone. */
export function todayInTimezone(timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function daysInMonth(year: number, month1: number): number {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate();
}

/** Week containing `today`, starting on `weekStartsOn` (0=Sun, 1=Mon). */
export function weekPeriod(today: string, weekStartsOn: 0 | 1): Period {
  const dow = new Date(toUtc(today)).getUTCDay();
  const back = (dow - weekStartsOn + 7) % 7;
  const start = addDays(today, -back);
  return { start, end: addDays(start, 7) };
}

/**
 * The "month" containing `today`, beginning on `monthStartDay` of each
 * calendar month (1 = ordinary calendar month; 26 = salary cycle 26th→25th).
 * Start day is clamped to the month's length (31 → Feb 28).
 */
export function monthPeriod(today: string, monthStartDay: number): Period {
  const [y, m, d] = today.split("-").map(Number);

  const startOf = (year: number, month1: number): string => {
    const day = Math.min(monthStartDay, daysInMonth(year, month1));
    return toIso(Date.UTC(year, month1 - 1, day));
  };

  const thisMonthStart = startOf(y, m);
  let start: string;
  if (d >= Number(thisMonthStart.slice(8, 10)) && today >= thisMonthStart) {
    start = thisMonthStart;
  } else {
    const [py, pm] = m === 1 ? [y - 1, 12] : [y, m - 1];
    start = startOf(py, pm);
  }
  const [sy, sm] = start.split("-").map(Number);
  const [ny, nm] = sm === 12 ? [sy + 1, 1] : [sy, sm + 1];
  return { start, end: startOf(ny, nm) };
}

export function dayPeriod(today: string): Period {
  return { start: today, end: addDays(today, 1) };
}

/** Immediately preceding period of the same length. */
export function previousPeriod(period: Period): Period {
  const len = daysBetween(period.start, period.end);
  return { start: addDays(period.start, -len), end: period.start };
}

export type TrendBucket = "day" | "week" | "month";

/** Daily buckets for short ranges, weekly/monthly for long ones. */
export function trendBucket(period: Period): TrendBucket {
  const len = daysBetween(period.start, period.end);
  if (len <= 31) return "day";
  if (len <= 182) return "week";
  return "month";
}
