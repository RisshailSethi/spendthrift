// Calendar (.ics) export for reminders. Pure functions; the browser turns the
// text into a download, so nothing leaves the visitor's device.
import type { BonusSummary, FeeInfo } from "./calc";
import { addDays } from "./dates";
import { money } from "./format";
import type { UserCard } from "./types";

export interface CalendarEvent {
  uid: string;
  /** All-day event on this date (YYYY-MM-DD). */
  date: string;
  title: string;
  description: string;
}

export interface ReminderSource {
  card: Pick<UserCard, "id" | "name" | "status">;
  bonus: Pick<BonusSummary, "milestones">;
  fee: FeeInfo | null;
}

export const RETENTION_LEAD_DAYS = 30;

/**
 * Reminders from today onward: welcome-bonus spend deadlines, timed-window
 * openings, expected annual fees, and a retention-call reminder 30 days
 * before each fee.
 */
export function buildReminders(sources: ReminderSource[], today: string): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  for (const { card, bonus, fee } of sources) {
    if (card.status !== "active") continue;
    for (const m of bonus.milestones) {
      if (m.status !== "pending") continue;
      if (m.windowed) {
        if (m.opens && m.opens >= today) {
          events.push({
            uid: `window-${card.id}-${m.index}`,
            date: m.opens,
            title: `Bonus window opens: ${card.name}`,
            description:
              m.spend > 1
                ? `Spend ${money(m.spend)} between ${m.opens} and ${m.deadline ?? "the end of the window"}.`
                : m.spend === 1
                  ? `Make a purchase before ${m.deadline ?? "the window closes"}.`
                  : "This part of the bonus posts automatically.",
          });
        }
      } else if (m.deadline && m.deadline >= today && m.remaining > 0) {
        events.push({
          uid: `spend-${card.id}-${m.index}`,
          date: m.deadline,
          title: `Minimum spend deadline: ${card.name}`,
          description: `Reach ${money(m.spend)} total spend by today for ${m.points.toLocaleString("en-CA")} bonus points.`,
        });
      }
    }
    if (fee) {
      events.push({
        uid: `fee-${card.id}-${fee.date}`,
        date: fee.date,
        title: `Annual fee expected: ${card.name}`,
        description: `${money(fee.amount)} annual fee is expected around today.`,
      });
      const call = addDays(fee.date, -RETENTION_LEAD_DAYS);
      if (call >= today) {
        events.push({
          uid: `retention-${card.id}-${fee.date}`,
          date: call,
          title: `Call about a retention offer: ${card.name}`,
          description: `The ${money(fee.amount)} annual fee is expected on ${fee.date}. Ask for a retention offer, switch products, or cancel.`,
        });
      }
    }
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || a.uid.localeCompare(b.uid));
}

function escapeText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Folds lines to 75 octets as RFC 5545 asks (approximated by characters). */
function fold(line: string): string {
  const parts: string[] = [];
  let rest = line;
  while (rest.length > 75) {
    parts.push(rest.slice(0, 75));
    rest = ` ${rest.slice(75)}`;
  }
  parts.push(rest);
  return parts.join("\r\n");
}

const compactDate = (iso: string) => iso.replace(/-/g, "");

export function toIcs(events: CalendarEvent[], stamp = new Date()): string {
  const dtstamp = stamp.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SpendThrift//Reminders//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const e of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.uid}@spendthrift`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;VALUE=DATE:${compactDate(e.date)}`,
      `DTEND;VALUE=DATE:${compactDate(addDays(e.date, 1))}`,
      `SUMMARY:${escapeText(e.title)}`,
      `DESCRIPTION:${escapeText(e.description)}`,
      "TRANSP:TRANSPARENT",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeText(e.title)}`,
      "TRIGGER:PT9H",
      "END:VALARM",
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** A data: URL for an "Add to calendar" link with a single event. */
export function icsHref(event: CalendarEvent): string {
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(toIcs([event]))}`;
}
