// Next-card planner: a sequenced plan of welcome bonuses that fits a player's
// monthly spend. Pure functions only — callers pass in everything it needs.
import { catalogFirstYearValue, eligibilityFor, entriesFor, bonusSummary, velocityHits, type Eligibility } from "./calc";
import { addMonths, daysBetween, formatDate, formatMonth } from "./dates";
import { money } from "./format";
import { VELOCITY_RULES } from "./seed/reference";
import type { CatalogCard, Inquiry, Issuer, Player, SpendEntry, UserCard, VelocityRule } from "./types";

const DAYS_PER_MONTH = 30.4375;

export interface PlannerInput {
  player: Player;
  /** This player's cards (any status). */
  playerCards: UserCard[];
  /** This player's hard inquiries. */
  inquiries: Inquiry[];
  /** All spend entries (only this player's cards are read). */
  spend: SpendEntry[];
  catalog: Map<string, CatalogCard>;
  issuers: Map<string, Issuer>;
  vals: Map<string, number>;
  householdIncome: number | null;
  today: string;
  /** How far ahead the plan schedules applications. */
  horizonMonths?: number;
  /** Cards that become eligible within this many months are considered. */
  lookaheadMonths?: number;
  velocityRules?: VelocityRule[];
}

export interface PlanPick {
  card: CatalogCard;
  value: number;
  /** Suggested application date. */
  applyOn: string;
  /** Average spend per month needed during the bonus period. */
  perMonth: number;
  months: number;
  why: string;
}

export type SkipReason = "ineligible" | "capacity" | "velocity" | "income";

export interface PlanSkip {
  card: CatalogCard;
  value: number;
  reason: SkipReason;
  why: string;
}

export interface Plan {
  /** "plan" when monthly spend is set; "ranking" falls back to today's ranking. */
  mode: "plan" | "ranking";
  monthlySpend: number | null;
  picks: PlanPick[];
  skipped: PlanSkip[];
  /** Spend already committed to bonuses in progress, per month from today. */
  committed: number[];
}

/** A card's spend requirement as amounts per month from approval (cumulative tiers only). */
export function spendSchedule(card: Pick<CatalogCard, "bonus_tiers">): number[] {
  const tiers = card.bonus_tiers
    .filter((t) => t.from === undefined && t.spend > 1)
    .map((t) => ({ spend: t.spend, months: Math.max(1, Math.round(t.days / DAYS_PER_MONTH)) }))
    .sort((a, b) => a.months - b.months || a.spend - b.spend);
  const schedule: number[] = [];
  let doneSpend = 0;
  let doneMonths = 0;
  for (const t of tiers) {
    if (t.spend <= doneSpend) continue;
    const months = Math.max(1, t.months - doneMonths);
    const per = (t.spend - doneSpend) / months;
    for (let i = 0; i < months; i += 1) schedule.push(per);
    doneSpend = t.spend;
    doneMonths = Math.max(doneMonths + months, t.months);
  }
  return schedule;
}

/** Adds `total` spread evenly over [from, to) into monthly buckets counted from `today`. */
function spread(buckets: number[], today: string, from: string, to: string, total: number) {
  const start = Math.max(0, Math.floor(daysBetween(today, from) / DAYS_PER_MONTH));
  const end = Math.max(start + 1, Math.ceil(daysBetween(today, to) / DAYS_PER_MONTH));
  const per = total / (end - start);
  for (let m = start; m < end && m < buckets.length; m += 1) buckets[m] += per;
}

/**
 * Monthly spend already needed by bonuses in progress (remaining spend spread
 * until each deadline), by pending applications (their full schedule from
 * today) and by planned cards (from their planned month).
 */
export function committedSpend(cards: UserCard[], spend: SpendEntry[], catalog: Map<string, CatalogCard>, today: string, months: number): number[] {
  const buckets = new Array(months).fill(0);
  for (const card of cards) {
    if (card.status === "active") {
      const summary = bonusSummary(card, entriesFor(spend, card.id), today);
      const open = summary.milestones.filter(
        (m) => m.status === "pending" && m.deadline && m.deadline >= today && m.remaining > 0 && m.spend > 1
      );
      for (const m of open.filter((x) => x.windowed && x.opens)) {
        spread(buckets, today, m.opens! > today ? m.opens! : today, m.deadline!, m.remaining);
      }
      // Cumulative tiers: each one only adds the spend beyond the tier before it.
      let covered = summary.spent;
      for (const m of open.filter((x) => !x.windowed).sort((x, y) => x.spend - y.spend)) {
        if (m.spend > covered) spread(buckets, today, today, m.deadline!, m.spend - covered);
        covered = Math.max(covered, m.spend);
      }
    } else if ((card.status === "pending" || card.status === "planned") && card.catalog_slug) {
      const cc = catalog.get(card.catalog_slug);
      if (!cc) continue;
      const start = card.status === "planned" && card.planned_for ? `${card.planned_for}-01` : today;
      const offset = Math.max(0, Math.round(daysBetween(today, start) / DAYS_PER_MONTH));
      spendSchedule(cc).forEach((amount, i) => {
        if (offset + i < months) buckets[offset + i] += amount;
      });
    }
  }
  return buckets;
}

function incomeFails(e: Eligibility) {
  return e.cautions.some((c) => c.startsWith("Needs"));
}

/**
 * Greedy plan: highest first-year value first, each at the earliest month
 * (from today or when it becomes eligible) where its minimum spend fits in the
 * player's monthly spend minus what's already committed, and no velocity rule
 * is hit. Without monthly spend, returns today's ranking of eligible cards.
 */
export function planNextCards(input: PlannerInput): Plan {
  const { player, playerCards, catalog, issuers, vals, today } = input;
  const horizon = input.horizonMonths ?? 12;
  const lookahead = input.lookaheadMonths ?? 6;
  const rules = input.velocityRules ?? VELOCITY_RULES;
  const lookaheadEnd = addMonths(today, lookahead);
  const monthly = player.monthly_spend && player.monthly_spend > 0 ? player.monthly_spend : null;

  const taken = new Set(playerCards.filter((c) => c.status === "planned" || c.status === "pending").map((c) => c.catalog_slug));
  const candidates = [...catalog.values()]
    .filter((c) => c.kind === "personal" && c.bonus_points > 0 && !taken.has(c.slug))
    .map((card) => ({
      card,
      value: catalogFirstYearValue(card, vals),
      elig: eligibilityFor(card, issuers.get(card.issuer_id), playerCards, catalog, player, input.householdIncome, today, {
        inquiries: input.inquiries,
        velocityRules: rules,
      }),
    }))
    .filter((x) => x.value > 0)
    .sort((a, b) => b.value - a.value || a.card.name.localeCompare(b.card.name));

  if (!monthly) {
    return {
      mode: "ranking",
      monthlySpend: null,
      picks: candidates
        .filter((x) => x.elig.state === "eligible" && !incomeFails(x.elig))
        .slice(0, 3)
        .map((x) => ({ card: x.card, value: x.value, applyOn: today, perMonth: 0, months: 0, why: x.elig.detail })),
      skipped: [],
      committed: [],
    };
  }

  // Long enough to hold the last pick's whole spend period.
  const span = horizon + 15;
  const committed = committedSpend(playerCards, input.spend, catalog, today, span);
  const used = [...committed];
  const picks: PlanPick[] = [];
  const skipped: PlanSkip[] = [];
  const planned: { issuer_id: string; date: string }[] = [];

  for (const { card, value, elig } of candidates) {
    if (incomeFails(elig)) {
      skipped.push({ card, value, reason: "income", why: elig.cautions.find((c) => c.startsWith("Needs")) ?? "Income requirement not met." });
      continue;
    }
    let from: string;
    if (elig.state === "eligible") from = today;
    else if (elig.state === "cooldown" && elig.eligibleFrom && elig.eligibleFrom <= lookaheadEnd) from = elig.eligibleFrom;
    else {
      skipped.push({
        card,
        value,
        reason: "ineligible",
        why:
          elig.state === "cooldown" && elig.eligibleFrom
            ? `Not eligible until ${formatDate(elig.eligibleFrom)}, past the ${lookahead}-month window.`
            : `${elig.label}: ${elig.detail}`,
      });
      continue;
    }

    const schedule = spendSchedule(card);
    const first = Math.max(0, Math.ceil(daysBetween(today, from) / DAYS_PER_MONTH - 1e-9));
    let placed = false;
    let blockedBy: SkipReason | null = null;
    let velocityMsg = "";
    for (let m = first; m < horizon; m += 1) {
      const applyOn = m === first ? from : addMonths(today, m);
      const hits = velocityHits(card.issuer_id, issuers.get(card.issuer_id), playerCards, input.inquiries, applyOn, rules, planned);
      if (hits.length) {
        blockedBy = blockedBy ?? "velocity";
        velocityMsg = velocityMsg || hits[0].message;
        continue;
      }
      const fits = schedule.every((amount, i) => used[m + i] + amount <= monthly + 0.01);
      if (!fits) {
        blockedBy = blockedBy === "velocity" ? "velocity" : "capacity";
        continue;
      }
      schedule.forEach((amount, i) => (used[m + i] += amount));
      planned.push({ issuer_id: card.issuer_id, date: applyOn });
      const perMonth = schedule.length ? Math.max(...schedule) : 0;
      const free = monthly - committed[m];
      const reasons: string[] = [];
      if (elig.state === "cooldown" && elig.eligibleFrom && m === first) reasons.push(`you're eligible again from ${formatDate(elig.eligibleFrom)}`);
      else if (m > first) reasons.push("your spend is committed to other bonuses until then");
      picks.push({
        card,
        value,
        applyOn,
        perMonth,
        months: schedule.length,
        why: [
          `${money(value)} first-year value.`,
          schedule.length
            ? `Needs about ${money(Math.ceil(perMonth))}/month for ${schedule.length} ${schedule.length === 1 ? "month" : "months"}; you'd have about ${money(Math.max(0, Math.floor(free)))}/month free before this card.`
            : "No minimum spend.",
          reasons.length ? `Starts ${formatMonth(applyOn)} because ${reasons.join(" and ")}.` : "",
        ]
          .filter(Boolean)
          .join(" "),
      });
      placed = true;
      break;
    }
    if (!placed) {
      const total = schedule.reduce((s, x) => s + x, 0);
      skipped.push({
        card,
        value,
        reason: blockedBy ?? "capacity",
        why:
          blockedBy === "velocity"
            ? `${velocityMsg} No month in the next ${horizon} works.`
            : `Its ${money(total)} minimum spend (about ${money(Math.ceil(Math.max(0, ...schedule)))}/month) would exceed your spend capacity in every month of the plan.`,
      });
    }
  }

  // Only explain skips that were worth more than something in the plan.
  const floor = picks.length ? Math.min(...picks.map((p) => p.value)) : -Infinity;
  return {
    mode: "plan",
    monthlySpend: monthly,
    picks: picks.sort((a, b) => a.applyOn.localeCompare(b.applyOn) || b.value - a.value),
    skipped: skipped.filter((s) => s.value > floor).slice(0, 6),
    committed: committed.slice(0, horizon),
  };
}
