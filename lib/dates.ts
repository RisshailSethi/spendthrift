// Date helpers that work on plain "YYYY-MM-DD" strings in UTC so that
// day counts never drift with daylight saving time.

const DAY_MS = 86_400_000;

export function todayISO(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function isISODate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

function toUTC(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUTC(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  return fromUTC(toUTC(iso) + days * DAY_MS);
}

export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

export function addYears(iso: string, years: number): string {
  return addMonths(iso, years * 12);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUTC(to) - toUTC(from)) / DAY_MS);
}

export function monthsBetween(from: string, to: string): number {
  return daysBetween(from, to) / 30.4375;
}

export function yearsBetween(from: string, to: string): number {
  return daysBetween(from, to) / 365.25;
}

export function maxDate(...dates: (string | null | undefined)[]): string | null {
  const valid = dates.filter((d): d is string => !!d);
  if (!valid.length) return null;
  return valid.reduce((a, b) => (a > b ? a : b));
}

export function formatDate(iso: string | null | undefined, opts: { year?: boolean } = {}): string {
  if (!iso) return "—";
  const date = new Date(toUTC(iso));
  return date.toLocaleDateString("en-CA", {
    month: "short",
    day: "numeric",
    year: opts.year === false ? undefined : "numeric",
    timeZone: "UTC",
  });
}

export function formatMonth(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(toUTC(iso.length === 7 ? `${iso}-01` : iso));
  return date.toLocaleDateString("en-CA", { month: "short", year: "numeric", timeZone: "UTC" });
}

/** "in 12 days", "today", "3 days ago" */
export function relativeDays(days: number): string {
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  if (days > 0) return `in ${days} days`;
  return `${Math.abs(days)} days ago`;
}
