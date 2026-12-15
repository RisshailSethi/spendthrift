// Domain logic: bonus progress, annual fees, bonus eligibility and card picks.
import { CATEGORIES } from "./categories";
import { addDays, addMonths, addYears, daysBetween, formatDate, formatMonth, maxDate } from "./dates";
import { money } from "./format";
import type {
  CatalogCard,
  CategoryKey,
  Issuer,
  Milestone,
  Player,
  Program,
  SpendEntry,
  UserCard,
} from "./types";

// ───────────── spend log ─────────────

const cents = (n: number) => Math.round(n * 100) / 100;

/** Entries for one card, oldest first. */
export function entriesFor(entries: SpendEntry[], cardId: number): SpendEntry[] {
  return entries
    .filter((e) => e.user_card_id === cardId)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id));
}

/** Sum of entries, optionally only those dated within [from, to] (inclusive; either end may be open). */
export function spendTotal(entries: SpendEntry[], from?: string | null, to?: string | null): number {
  return cents(
    entries.filter((e) => (!from || e.date >= from) && (!to || e.date <= to)).reduce((s, e) => s + (Number(e.amount) || 0), 0)
  );
}

// ───────────── welcome bonus milestones ─────────────

/**
 * posted / missed: settled.
 * awaiting: requirement met (or nothing to do), waiting for points to post.
 * overdue: spend target missed and the deadline has passed.
 * active: the cumulative spend target you're working toward now.
 * upcoming: a later cumulative target.
 * scheduled: a timed window that hasn't opened yet ("spend $500 in month 13").
 * window: a timed window that is open now.
 */
export type MilestoneState = "posted" | "missed" | "awaiting" | "overdue" | "active" | "upcoming" | "scheduled" | "window";

export interface MilestoneView extends Milestone {
  index: number;
  state: MilestoneState;
  daysLeft: number | null;
  /** Spend counted toward this milestone (inside the window, for timed windows). */
  spent: number;
  remaining: number;
  windowed: boolean;
}

export function isWindowed(m: Pick<Milestone, "opens" | "from">): boolean {
  return !!m.opens || (m.from !== null && m.from !== undefined);
}

export interface BonusSummary {
  hasBonus: boolean;
  /** Total logged spend on the card. */
  spent: number;
  totalPoints: number;
  postedPoints: number;
  pendingPoints: number;
  milestones: MilestoneView[];
  /** The milestone you're currently spending toward. */
  active: MilestoneView | null;
  awaiting: MilestoneView[];
  overdue: MilestoneView[];
  /** Timed windows open right now. */
  windows: MilestoneView[];
  /** Largest cumulative spend target (timed windows excluded). */
  finalTarget: number;
  complete: boolean;
  /** Spend progress toward the active (or final) target, 0–100. */
  pct: number;
  target: number;
  perDay: number | null;
}

/**
 * `entries` are the card's spend entries. Cumulative milestones count every
 * entry; timed windows count only entries dated between `opens` and `deadline`.
 */
export function bonusSummary(card: Pick<UserCard, "milestones">, entries: SpendEntry[], today: string): BonusSummary {
  const progress = spendTotal(entries);
  let activeAssigned = false;
  const milestones: MilestoneView[] = card.milestones.map((m, index) => {
    const windowed = isWindowed(m);
    const daysLeft = m.deadline ? daysBetween(today, m.deadline) : null;
    const spent = windowed ? (m.opens ? spendTotal(entries, m.opens, m.deadline) : 0) : progress;
    const remaining = Math.max(0, m.spend - spent);
    let state: MilestoneState;
    if (m.status === "posted") state = "posted";
    else if (m.status === "missed") state = "missed";
    else if (windowed) {
      if (m.opens && today < m.opens) state = "scheduled";
      else if (!m.opens) state = "scheduled"; // dates unknown until the card is approved
      else if (remaining > 0 && daysLeft !== null && daysLeft >= 0) state = "window";
      else state = "awaiting";
    } else if (remaining <= 0) state = "awaiting";
    else if (daysLeft !== null && daysLeft < 0) state = "overdue";
    else if (!activeAssigned) {
      state = "active";
      activeAssigned = true;
    } else state = "upcoming";
    return { ...m, index, state, daysLeft, spent, remaining, windowed };
  });

  const totalPoints = milestones.reduce((s, m) => s + m.points, 0);
  const postedPoints = milestones.filter((m) => m.state === "posted").reduce((s, m) => s + m.points, 0);
  const missedPoints = milestones.filter((m) => m.state === "missed").reduce((s, m) => s + m.points, 0);
  const active = milestones.find((m) => m.state === "active") ?? null;
  const awaiting = milestones.filter((m) => m.state === "awaiting");
  const overdue = milestones.filter((m) => m.state === "overdue");
  const windows = milestones.filter((m) => m.state === "window");
  const finalTarget = milestones.filter((m) => !m.windowed).reduce((max, m) => Math.max(max, m.spend), 0);
  const target = active?.spend ?? finalTarget;
  const pct = target > 0 ? Math.min(100, (progress / target) * 100) : 100;
  const perDay = active && active.daysLeft !== null ? active.remaining / Math.max(active.daysLeft, 1) : null;

  return {
    hasBonus: milestones.length > 0,
    spent: progress,
    totalPoints,
    postedPoints,
    pendingPoints: totalPoints - postedPoints - missedPoints,
    milestones,
    active,
    awaiting,
    overdue,
    windows,
    finalTarget,
    complete: milestones.length > 0 && milestones.every((m) => m.state === "posted" || m.state === "missed"),
    pct,
    target,
    perDay,
  };
}

/** Builds dated milestones for a new card from a catalog card's bonus tiers. */
export function milestonesFromCatalog(card: CatalogCard, startDate: string | null): Milestone[] {
  return card.bonus_tiers.map((t) => ({
    points: t.points,
    spend: t.spend,
    deadline: startDate ? addDays(startDate, t.days) : null,
    days: t.days,
    opens: startDate && t.from !== undefined ? addDays(startDate, t.from) : null,
    from: t.from ?? null,
    note: t.note ?? null,
    status: "pending" as const,
  }));
}

// ───────────── fees, age, value ─────────────

export interface FeeInfo {
  date: string;
  days: number;
  amount: number;
  firstAnniversary: boolean;
}

export function nextFee(card: UserCard, today: string): FeeInfo | null {
  if (card.status !== "active" || !(card.annual_fee > 0)) return null;
  const anchor = card.approved_date ?? card.applied_date;
  if (!anchor) return null;
  let years = 1;
  let date = addYears(anchor, years);
  while (date < today) {
    years += 1;
    date = addYears(anchor, years);
  }
  return { date, days: daysBetween(today, date), amount: card.annual_fee, firstAnniversary: years === 1 };
}

/** Approximate annual fees paid so far, assuming the current fee every year. */
export function feesPaid(card: UserCard, today: string): number {
  const anchor = card.approved_date;
  if (!anchor || !(card.annual_fee > 0) || card.status === "planned" || card.status === "denied") return 0;
  const end = card.closed_date ?? today;
  let count = card.first_year_waived ? 0 : 1;
  for (let k = 1; addYears(anchor, k) <= end; k += 1) count += 1;
  return count * card.annual_fee;
}

export function cardAgeYears(card: UserCard, today: string): number | null {
  if (!card.approved_date) return null;
  const end = card.closed_date ?? today;
  return Math.max(0, daysBetween(card.approved_date, end) / 365.25);
}

export function pointsValue(units: number, programId: string | null | undefined, vals: Map<string, number>): number {
  if (!programId) return 0;
  return (units * (vals.get(programId) ?? 1)) / 100;
}

/** Value of the bonus points that have posted, plus what's still pending. */
export function cardBonusValue(card: UserCard, entries: SpendEntry[], vals: Map<string, number>, today: string) {
  const s = bonusSummary(card, entries, today);
  const override = card.bonus_value_override;
  if (override !== null && override !== undefined) {
    if (s.totalPoints > 0) {
      const share = override / s.totalPoints;
      return { earned: s.postedPoints * share, pending: s.pendingPoints * share };
    }
    return card.bonus_received_date ? { earned: override, pending: 0 } : { earned: 0, pending: override };
  }
  return {
    earned: pointsValue(s.postedPoints, card.program_id, vals),
    pending: pointsValue(s.pendingPoints, card.program_id, vals),
  };
}

export function catalogBonusValue(card: CatalogCard, vals: Map<string, number>): number {
  return pointsValue(card.bonus_points, card.program_id, vals);
}

/** Welcome bonus value minus any first-year fee. */
export function catalogFirstYearValue(card: CatalogCard, vals: Map<string, number>): number {
  return catalogBonusValue(card, vals) - (card.first_year_waived ? 0 : card.annual_fee);
}

// ───────────── earn rates ─────────────

export function earnRateFor(card: CatalogCard, cat: CategoryKey): { rate: number; label?: string } {
  const match = card.earn_rates.find((e) => e.cat === cat);
  return match ? { rate: match.rate, label: match.label } : { rate: card.base_rate };
}

/** Return on spend (as %) for a category, net of foreign transaction fees for foreign spending. */
export function returnPct(card: CatalogCard, cat: CategoryKey, vals: Map<string, number>, fxFee?: number | null): number {
  const { rate } = earnRateFor(card, cat);
  const pct = rate * (vals.get(card.program_id) ?? 1);
  if (cat === "foreign") return pct - (fxFee ?? card.fx_fee);
  return pct;
}

export interface CategoryPick {
  key: CategoryKey;
  label: string;
  card: UserCard;
  catalog: CatalogCard;
  pct: number;
  runnerUp?: { card: UserCard; pct: number };
}

export function bestCardsByCategory(
  cards: UserCard[],
  catalog: Map<string, CatalogCard>,
  vals: Map<string, number>
): CategoryPick[] {
  const candidates = cards
    .filter((c) => c.status === "active" && c.catalog_slug && catalog.has(c.catalog_slug))
    .map((c) => ({ card: c, catalog: catalog.get(c.catalog_slug!)! }));
  if (!candidates.length) return [];
  return CATEGORIES.map(({ key, label }) => {
    const ranked = candidates
      .map((c) => ({ ...c, pct: returnPct(c.catalog, key, vals, c.card.fx_fee) }))
      .sort((a, b) => b.pct - a.pct);
    const [best, second] = ranked;
    return {
      key,
      label,
      card: best.card,
      catalog: best.catalog,
      pct: best.pct,
      runnerUp: second ? { card: second.card, pct: second.pct } : undefined,
    };
  });
}

// ───────────── welcome bonus eligibility ─────────────

export type EligibilityState = "eligible" | "held" | "cooldown" | "once";

export interface Eligibility {
  state: EligibilityState;
  label: string;
  detail: string;
  eligibleFrom: string | null;
  cautions: string[];
}

const AEROPLAN_TIERS: Record<string, string> = {
  core: "entry-level",
  premium: "Visa Infinite-level",
  "premium-plus": "premium",
  business: "business",
};

export function eligibilityFor(
  cc: CatalogCard,
  issuer: Issuer | undefined,
  playerCards: UserCard[],
  catalog: Map<string, CatalogCard>,
  player: Player | null,
  householdIncome: number | null,
  today: string
): Eligibility {
  const scope = cc.churn_scope;
  const months = cc.churn_months;
  const issuerName = issuer?.short_name ?? "This issuer";
  const history = playerCards.filter((c) => c.status === "active" || c.status === "pending" || c.status === "closed");

  const matches = history.filter((c) => {
    if (c.catalog_slug === cc.slug) return true;
    if (scope === "family" && cc.family && c.catalog_slug) return catalog.get(c.catalog_slug)?.family === cc.family;
    if (scope === "issuer") return c.issuer_id === cc.issuer_id;
    return false;
  });

  const cautions: string[] = [];

  if (player?.income != null && (cc.min_personal_income || cc.min_household_income)) {
    const personalOk = cc.min_personal_income ? player.income >= cc.min_personal_income : false;
    const householdOk = cc.min_household_income && householdIncome != null ? householdIncome >= cc.min_household_income : false;
    if (!personalOk && !householdOk) {
      cautions.push(
        `Needs ${money(cc.min_personal_income)} personal or ${money(cc.min_household_income)} household income.`
      );
    }
  }

  if (cc.aeroplan_tier) {
    const recent = playerCards.find((c) => {
      if (c.catalog_slug === cc.slug || !c.catalog_slug || !c.approved_date) return false;
      const other = catalog.get(c.catalog_slug);
      return other?.aeroplan_tier === cc.aeroplan_tier && daysBetween(c.approved_date, today) < 365;
    });
    if (recent) {
      cautions.push(
        `Aeroplan may withhold the bonus: you opened another ${AEROPLAN_TIERS[cc.aeroplan_tier] ?? ""} Aeroplan card (${recent.name}) on ${formatDate(recent.approved_date)}.`
      );
    }
  }

  if (cc.issuer_id === "bmo") {
    const recentBmo = playerCards.filter(
      (c) => c.issuer_id === "bmo" && (c.approved_date ?? c.applied_date) && daysBetween((c.approved_date ?? c.applied_date)!, today) < 365
    ).length;
    if (recentBmo >= 2) cautions.push(`BMO may decline you: you've opened ${recentBmo} BMO cards in the past 12 months.`);
  }

  const held = matches.find((c) => c.status === "active" || c.status === "pending");
  if (held) {
    const same = held.catalog_slug === cc.slug;
    return {
      state: "held",
      label: same ? "You have this card" : "Related card open",
      detail: same
        ? scope === "lifetime"
          ? `${issuerName} bonuses are generally once per card.`
          : months
            ? `Close it and wait about ${months} months before applying again.`
            : "You can't earn the bonus while you hold the card."
        : `You hold the ${held.name}. ${issuerName}'s rule counts the whole ${scope === "issuer" ? "bank" : "card family"}.`,
      eligibleFrom: null,
      cautions,
    };
  }

  if (scope === "lifetime" && matches.length) {
    return {
      state: "once",
      label: "Bonus used",
      detail: `${issuerName} welcome bonuses are generally once per card, per lifetime.`,
      eligibleFrom: null,
      cautions,
    };
  }

  const last = maxDate(...matches.flatMap((c) => [c.approved_date, c.closed_date, c.bonus_received_date]));
  if (last && months) {
    const eligibleFrom = addMonths(last, months);
    if (scope !== "none" && eligibleFrom > today) {
      return {
        state: "cooldown",
        label: `Eligible ${formatMonth(eligibleFrom)}`,
        detail: `${issuerName}'s ${months}-month rule: your last ${scope === "card" ? "one of these" : scope === "family" ? "card in this family" : `${issuerName} card`} was active on ${formatDate(last)}.`,
        eligibleFrom,
        cautions,
      };
    }
    if (scope === "none" && eligibleFrom > today) {
      cautions.push(`${issuerName} has no published rule, but many people wait about ${months} months after closing (${formatDate(eligibleFrom)}).`);
    }
    return {
      state: "eligible",
      label: "Eligible",
      detail: scope === "none" ? `You've had this card before. ${issuer?.rule_summary ?? ""}` : "Your waiting period has passed.",
      eligibleFrom,
      cautions,
    };
  }

  return {
    state: "eligible",
    label: "Eligible",
    detail: matches.length ? "You've held this card before." : "You haven't held this card.",
    eligibleFrom: null,
    cautions,
  };
}

export function householdIncome(players: Player[]): number | null {
  const known = players.filter((p) => p.income != null);
  if (!known.length) return null;
  return known.reduce((s, p) => s + (p.income ?? 0), 0);
}

export function programById(programs: Map<string, Program>, id: string | null | undefined) {
  return id ? programs.get(id) : undefined;
}
