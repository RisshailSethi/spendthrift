// Domain logic: bonus progress, annual fees, bonus eligibility and card picks.
import { CATEGORIES } from "./categories";
import { addDays, addMonths, addYears, daysBetween, formatDate, formatMonth, maxDate } from "./dates";
import { money } from "./format";
import { VELOCITY_RULES } from "./seed/reference";
import type {
  CatalogCard,
  CategoryKey,
  ClockStart,
  Inquiry,
  Issuer,
  Milestone,
  Player,
  Program,
  RuleConfidence,
  SpendEntry,
  UserCard,
  VelocityRule,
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
  /** The issuer rule applied (issuer id), or null when the issuer is unknown. */
  ruleId: string | null;
  /** Which date the rule's waiting period counts from. */
  clockStarts: ClockStart;
  /** The date the waiting period was counted from, when one applied. */
  clockStart: string | null;
  confidence: RuleConfidence;
  sourceUrl: string | null;
  lastVerified: string | null;
}

const AEROPLAN_TIERS: Record<string, string> = {
  core: "entry-level",
  premium: "Visa Infinite-level",
  "premium-plus": "premium",
  business: "business",
};

/**
 * One stretch of time a card account spent as one product. A card with no
 * product switches has a single period covering the whole account.
 */
export interface ProductPeriod {
  card: UserCard;
  slug: string | null;
  issuer_id: string | null;
  /** True for the product the account was opened as. */
  original: boolean;
  /** Approval date for the original product; the switch date otherwise. */
  start: string | null;
  /** Switch-away date, or the account's closing date for the last period. */
  end: string | null;
  /** Whether the account still holds this product. */
  current: boolean;
}

export function productPeriods(card: UserCard): ProductPeriod[] {
  const changes = [...(card.product_changes ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const slugs = changes.length ? [changes[0].from_slug, ...changes.map((c) => c.to_slug)] : [card.catalog_slug];
  return slugs.map((slug, i) => {
    const last = i === slugs.length - 1;
    return {
      card,
      slug,
      issuer_id: card.issuer_id,
      original: i === 0,
      start: i === 0 ? card.approved_date : changes[i - 1].date,
      end: last ? card.closed_date : changes[i].date,
      current: last && (card.status === "active" || card.status === "pending"),
    };
  });
}

/** The date a period starts the rule's clock, or null if it has none. */
function clockDate(p: ProductPeriod, clock: ClockStart, countsSwitch: boolean): string | null {
  const opened = p.original ? p.start : countsSwitch ? p.start : null;
  // A switch away only counts as a closure when switches count; a real closure always does.
  const closedBySwitch = !p.current && p.end !== null && p.end !== p.card.closed_date;
  const closed = p.current ? null : closedBySwitch && !countsSwitch ? null : p.end;
  const bonus = p.original ? p.card.bonus_received_date : null;
  switch (clock) {
    case "approval":
      return opened;
    case "closure":
      return closed ?? opened;
    case "bonus_received":
      return bonus ?? opened;
    case "latest_of_any":
    default:
      return maxDate(opened, closed, bonus);
  }
}

export interface VelocityHit {
  rule: VelocityRule;
  count: number;
  message: string;
}

/**
 * Velocity rules that would be hit by applying on `date`. Counts cards applied
 * for or approved within each rule's window (plus `extra` planned
 * applications) and hard inquiries that aren't linked to a card, where the
 * lender matches the issuer.
 */
export function velocityHits(
  issuerId: string,
  issuer: Pick<Issuer, "name" | "short_name"> | undefined,
  playerCards: Pick<UserCard, "issuer_id" | "approved_date" | "applied_date">[],
  inquiries: Pick<Inquiry, "lender" | "date" | "user_card_id">[],
  date: string,
  rules: VelocityRule[],
  extra: { issuer_id: string; date: string }[] = []
): VelocityHit[] {
  const hits: VelocityHit[] = [];
  for (const rule of rules) {
    if (rule.issuer_id !== "all" && rule.issuer_id !== issuerId) continue;
    const since = addMonths(date, -rule.window_months);
    const inWindow = (d: string | null | undefined) => !!d && d > since && d <= date;
    const matchesIssuer = (id: string | null) => rule.issuer_id === "all" || id === rule.issuer_id;
    const names = [issuer?.name, issuer?.short_name].filter((n): n is string => !!n).map((n) => n.toLowerCase());
    const lenderMatches = (lender: string) =>
      rule.issuer_id === "all" || names.some((n) => lender.toLowerCase().includes(n)) || lender.toLowerCase() === rule.issuer_id;
    const count =
      playerCards.filter((c) => matchesIssuer(c.issuer_id) && inWindow(c.approved_date ?? c.applied_date)).length +
      extra.filter((e) => matchesIssuer(e.issuer_id) && inWindow(e.date)).length +
      inquiries.filter((i) => i.user_card_id === null && inWindow(i.date) && lenderMatches(i.lender)).length;
    if (count >= rule.max_applications) {
      hits.push({
        rule,
        count,
        message: rule.message
          .replace("{count}", String(count))
          .replace("{issuer}", issuer?.short_name ?? rule.issuer_id)
          .replace("{months}", String(rule.window_months)),
      });
    }
  }
  return hits;
}

export interface EligibilityOptions {
  /** The player's hard inquiries, for velocity rules. */
  inquiries?: Inquiry[];
  velocityRules?: VelocityRule[];
}

export function eligibilityFor(
  cc: CatalogCard,
  issuer: Issuer | undefined,
  playerCards: UserCard[],
  catalog: Map<string, CatalogCard>,
  player: Player | null,
  householdIncome: number | null,
  today: string,
  options: EligibilityOptions = {}
): Eligibility {
  const scope = cc.churn_scope;
  const months = cc.churn_months;
  const issuerName = issuer?.short_name ?? "This issuer";
  const clockStarts: ClockStart = issuer?.clock_starts ?? "latest_of_any";
  const countsSwitch = issuer?.counts_product_switch ?? false;
  const ruleInfo = {
    ruleId: issuer?.id ?? null,
    clockStarts,
    confidence: issuer?.confidence ?? ("unverified" as RuleConfidence),
    sourceUrl: issuer?.source_url ?? null,
    lastVerified: issuer?.last_verified ?? null,
  };
  const history = playerCards.filter((c) => c.status === "active" || c.status === "pending" || c.status === "closed");

  const periodMatches = (p: ProductPeriod) => {
    if (p.slug === cc.slug) return true;
    if (scope === "family" && cc.family && p.slug) return catalog.get(p.slug)?.family === cc.family;
    if (scope === "issuer") return p.issuer_id === cc.issuer_id;
    return false;
  };
  // A product you switched into only counts when the issuer counts switches, unless you
  // hold it right now or closed the account while it was that product.
  const matches = history
    .flatMap(productPeriods)
    .filter((p) => periodMatches(p) && (p.original || countsSwitch || p.current || (p.end !== null && p.end === p.card.closed_date)));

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

  for (const hit of velocityHits(cc.issuer_id, issuer, playerCards, options.inquiries ?? [], today, options.velocityRules ?? VELOCITY_RULES)) {
    cautions.push(hit.message);
  }

  const held = matches.find((p) => p.current);
  if (held) {
    const same = held.slug === cc.slug;
    return {
      state: "held",
      label: same ? "You have this card" : "Related card open",
      detail: same
        ? scope === "lifetime"
          ? `${issuerName} bonuses are generally once per card.`
          : months
            ? `Close it and wait about ${months} months before applying again.`
            : "You can't earn the bonus while you hold the card."
        : `You hold the ${held.card.name}. ${issuerName}'s rule counts the whole ${scope === "issuer" ? "bank" : "card family"}.`,
      eligibleFrom: null,
      cautions,
      ...ruleInfo,
      clockStart: null,
    };
  }

  if (scope === "lifetime" && matches.length) {
    return {
      state: "once",
      label: "Bonus used",
      detail: `${issuerName} welcome bonuses are generally once per card, per lifetime.`,
      eligibleFrom: null,
      cautions,
      ...ruleInfo,
      clockStart: null,
    };
  }

  const last = maxDate(...matches.map((p) => clockDate(p, clockStarts, countsSwitch)));
  if (last && months) {
    const eligibleFrom = addMonths(last, months);
    if (scope !== "none" && eligibleFrom > today) {
      return {
        state: "cooldown",
        label: `Eligible ${formatMonth(eligibleFrom)}`,
        detail: `${issuerName}'s ${months}-month rule counts from ${CLOCK_LABEL[clockStarts]}: your last ${scope === "card" ? "one of these" : scope === "family" ? "card in this family" : `${issuerName} card`} ${CLOCK_EVENT[clockStarts]} ${formatDate(last)}.`,
        eligibleFrom,
        cautions,
        ...ruleInfo,
        clockStart: last,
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
      ...ruleInfo,
      clockStart: last,
    };
  }

  return {
    state: "eligible",
    label: "Eligible",
    detail: matches.length ? "You've held this card before." : "You haven't held this card.",
    eligibleFrom: null,
    cautions,
    ...ruleInfo,
    clockStart: null,
  };
}

const CLOCK_LABEL: Record<ClockStart, string> = {
  approval: "approval",
  closure: "closing",
  bonus_received: "when the bonus posted",
  latest_of_any: "the latest of approval, closing or bonus",
};

const CLOCK_EVENT: Record<ClockStart, string> = {
  approval: "was approved on",
  closure: "was closed on",
  bonus_received: "earned its bonus on",
  latest_of_any: "was active on",
};

export const CONFIDENCE_LABEL: Record<RuleConfidence, string> = {
  confirmed: "Confirmed in the issuer's terms",
  reported: "Reported by other churners",
  unverified: "Not yet verified",
};

export function householdIncome(players: Player[]): number | null {
  const known = players.filter((p) => p.income != null);
  if (!known.length) return null;
  return known.reduce((s, p) => s + (p.income ?? 0), 0);
}

export function programById(programs: Map<string, Program>, id: string | null | undefined) {
  return id ? programs.get(id) : undefined;
}
