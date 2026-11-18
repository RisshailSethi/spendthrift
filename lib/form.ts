// Helpers for reading and validating FormData in server actions.
import { isISODate } from "./dates";
import type { Milestone, MilestoneStatus } from "./types";

export function str(fd: FormData, key: string, max = 2000): string | null {
  const value = fd.get(key);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

export function num(fd: FormData, key: string): number | null {
  const raw = str(fd, key);
  if (raw === null) return null;
  const value = Number(raw.replace(/[$,\s]/g, ""));
  return Number.isFinite(value) ? value : null;
}

export function int(fd: FormData, key: string): number | null {
  const value = num(fd, key);
  return value === null ? null : Math.round(value);
}

export function date(fd: FormData, key: string): string | null {
  const raw = str(fd, key);
  return raw && isISODate(raw) ? raw : null;
}

/** "YYYY-MM" from a month input. */
export function month(fd: FormData, key: string): string | null {
  const raw = str(fd, key);
  return raw && /^\d{4}-\d{2}$/.test(raw) ? raw : null;
}

export function bool(fd: FormData, key: string): boolean {
  const value = fd.get(key);
  return value === "on" || value === "true" || value === "1";
}

export function id(fd: FormData, key = "id"): number | null {
  const value = int(fd, key);
  return value && value > 0 ? value : null;
}

const STATUSES: MilestoneStatus[] = ["pending", "posted", "missed"];

export function parseMilestones(raw: string | null): Milestone[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.slice(0, 12).flatMap((m): Milestone[] => {
    if (!m || typeof m !== "object") return [];
    const o = m as Record<string, unknown>;
    const points = Math.max(0, Math.round(Number(o.points) || 0));
    const spend = Math.max(0, Number(o.spend) || 0);
    if (!points && !spend) return [];
    const status = STATUSES.includes(o.status as MilestoneStatus) ? (o.status as MilestoneStatus) : "pending";
    return [
      {
        points,
        spend,
        deadline: isISODate(o.deadline) ? o.deadline : null,
        days: Number.isInteger(o.days) && (o.days as number) >= 0 && (o.days as number) < 2000 ? (o.days as number) : null,
        opens: isISODate(o.opens) ? o.opens : null,
        from: Number.isInteger(o.from) && (o.from as number) >= 0 && (o.from as number) < 2000 ? (o.from as number) : null,
        note: typeof o.note === "string" && o.note.trim() ? o.note.trim().slice(0, 200) : null,
        status,
        posted_date: isISODate(o.posted_date) ? o.posted_date : null,
      },
    ];
  });
}
