// Action items for the dashboard.
import type { CardView } from "./cards";
import { daysBetween, formatDate, formatMonth, relativeDays } from "./dates";
import { money, programAmount } from "./format";
import type { CalendarEvent } from "./ics";
import type { BankBonus } from "./types";

export type AlertTone = "red" | "amber" | "green" | "blue";

export interface Alert {
  key: string;
  tone: AlertTone;
  title: string;
  detail: string;
  href: string;
  /** Lower sorts first within a tone. */
  order: number;
  /** For "Add to calendar", when the alert has a date to remember. */
  calendar?: CalendarEvent;
}

const TONE_RANK: Record<AlertTone, number> = { red: 0, amber: 1, green: 2, blue: 3 };

export function buildAlerts(views: CardView[], bankBonuses: BankBonus[], today: string): Alert[] {
  const alerts: Alert[] = [];

  for (const v of views) {
    const { card, bonus, fee, program } = v;
    const href = `/cards/view?id=${card.id}`;

    if (card.status === "active") {
      for (const m of bonus.overdue) {
        alerts.push({
          key: `overdue-${card.id}-${m.index}`,
          tone: "red",
          title: `Spend deadline passed on ${card.name}`,
          detail: `Needed ${money(m.spend)} by ${formatDate(m.deadline)} for ${programAmount(m.points, program)}. Mark it missed or check with the issuer.`,
          href,
          order: m.daysLeft ?? 0,
        });
      }
      if (bonus.active && bonus.active.daysLeft !== null && bonus.active.daysLeft <= 30) {
        alerts.push({
          key: `spend-${card.id}`,
          tone: "amber",
          title: `Spend ${money(bonus.active.remaining)} more on ${card.name}`,
          detail: `Due ${relativeDays(bonus.active.daysLeft)} (${formatDate(bonus.active.deadline)})${
            bonus.perDay ? ` · about ${money(Math.ceil(bonus.perDay))} a day` : ""
          } for ${programAmount(bonus.active.points, program)}.`,
          href,
          calendar: bonus.active.deadline
            ? {
                uid: `spend-${card.id}-${bonus.active.index}`,
                date: bonus.active.deadline,
                title: `Minimum spend deadline: ${card.name}`,
                description: `Reach ${money(bonus.active.spend)} total spend for ${programAmount(bonus.active.points, program)}.`,
              }
            : undefined,
          order: bonus.active.daysLeft,
        });
      }
      for (const m of bonus.windows) {
        alerts.push({
          key: `window-${card.id}-${m.index}`,
          tone: "amber",
          title:
            m.spend > 1
              ? `Spend ${money(m.spend)} on ${card.name} by ${formatDate(m.deadline)}`
              : `Make a purchase on ${card.name} by ${formatDate(m.deadline)}`,
          detail: `${m.note ?? "Bonus window"} — earns ${programAmount(m.points, program)}. The window closes ${relativeDays(m.daysLeft ?? 0)}.`,
          href,
          order: m.daysLeft ?? 0,
        });
      }
      for (const m of bonus.awaiting) {
        alerts.push({
          key: `awaiting-${card.id}-${m.index}`,
          tone: "green",
          title: `${programAmount(m.points, program)} should post on ${card.name}`,
          detail: m.windowed
            ? m.spend > 0 && m.remaining <= 0
              ? "You've logged the spend for this window. Mark the points posted when they arrive."
              : m.spend > 0
              ? "The bonus window has closed. If you made the qualifying spend, mark the points posted when they arrive — otherwise mark it missed."
              : "This part of the bonus posts automatically. Mark it posted when it arrives."
            : "You've met the spend. Points usually post within one or two statements — mark them posted when they arrive.",
          href,
          order: 0,
        });
      }
    }

    if (fee && fee.days <= 45) {
      alerts.push({
        key: `fee-${card.id}`,
        tone: "amber",
        title: `${money(fee.amount)} annual fee on ${card.name} ${relativeDays(fee.days)}`,
        detail: `Decide before ${formatDate(fee.date)}: keep it, ask for a retention offer, switch to a no-fee card, or cancel.`,
        href,
        calendar: {
          uid: `fee-${card.id}-${fee.date}`,
          date: fee.date,
          title: `Annual fee expected: ${card.name}`,
          description: `${money(fee.amount)} annual fee. Ask for a retention offer, switch products, or cancel before it posts.`,
        },
        order: fee.days,
      });
    }

    if (card.status === "pending" && card.applied_date && daysBetween(card.applied_date, today) >= 7) {
      alerts.push({
        key: `pending-${card.id}`,
        tone: "blue",
        title: `Still waiting on ${card.name}`,
        detail: `You applied ${relativeDays(-daysBetween(card.applied_date, today))}. Mark it approved or denied when you hear back.`,
        href,
        order: daysBetween(card.applied_date, today),
      });
    }

    if (card.status === "planned" && card.planned_for && card.planned_for <= today.slice(0, 7)) {
      alerts.push({
        key: `planned-${card.id}`,
        tone: "blue",
        title: `Planned: apply for ${card.name}`,
        detail: `You planned this card for ${formatMonth(card.planned_for)}.`,
        href,
        order: 0,
      });
    }

    const again = v.againEligibility;
    if (card.status === "closed" && again?.eligibleFrom) {
      const since = daysBetween(again.eligibleFrom, today);
      if (again.state === "eligible" && since >= 0 && since <= 60) {
        alerts.push({
          key: `again-${card.id}`,
          tone: "green",
          title: `${card.name} bonus is available to you again`,
          detail: `The waiting period ended ${formatDate(again.eligibleFrom)}. Check the current offer before applying.`,
          href: v.catalog ? `/explore/${v.catalog.slug}` : href,
          order: -since,
        });
      } else if (again.state === "cooldown" && since >= -30) {
        alerts.push({
          key: `again-soon-${card.id}`,
          tone: "blue",
          title: `${card.name} bonus available again soon`,
          detail: `Eligible from ${formatDate(again.eligibleFrom)}.`,
          href: v.catalog ? `/explore/${v.catalog.slug}` : href,
          calendar: {
            uid: `again-${card.id}-${again.eligibleFrom}`,
            date: again.eligibleFrom,
            title: `${card.name} bonus available again`,
            description: "The waiting period ends today. Check the current offer before applying.",
          },
          order: -since,
        });
      }
    }
  }

  for (const b of bankBonuses) {
    if (b.closed_date) continue;
    const name = b.account_name ? `${b.bank} ${b.account_name}` : b.bank;
    if (!b.bonus_received_date && b.requirement_deadline) {
      const days = daysBetween(today, b.requirement_deadline);
      if (days >= 0 && days <= 14) {
        alerts.push({
          key: `bank-req-${b.id}`,
          tone: "amber",
          title: `Finish the requirements for ${name}`,
          detail: `Due ${relativeDays(days)} for the ${money(b.bonus_amount)} bonus.`,
          href: "/bank-bonuses",
          calendar: {
            uid: `bank-req-${b.id}`,
            date: b.requirement_deadline,
            title: `Bank bonus requirements due: ${name}`,
            description: `Finish the requirements for the ${money(b.bonus_amount)} bonus.`,
          },
          order: days,
        });
      } else if (days < 0 && days >= -90) {
        alerts.push({
          key: `bank-wait-${b.id}`,
          tone: "blue",
          title: `Waiting for the ${name} bonus`,
          detail: `Requirements were due ${formatDate(b.requirement_deadline)}. Mark it received when ${money(b.bonus_amount)} arrives.`,
          href: "/bank-bonuses",
          order: -days,
        });
      }
    }
    if (b.bonus_received_date && b.keep_open_until && b.keep_open_until <= today) {
      alerts.push({
        key: `bank-close-${b.id}`,
        tone: "green",
        title: `You can close ${name}`,
        detail: `The minimum open period ended ${formatDate(b.keep_open_until)}.`,
        href: "/bank-bonuses",
        order: 0,
      });
    }
  }

  return alerts.sort((a, b) => TONE_RANK[a.tone] - TONE_RANK[b.tone] || a.order - b.order);
}
