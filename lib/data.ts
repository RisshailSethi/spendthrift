// Read-side data access. Reference data (cards, issuers, programs) is bundled
// from lib/seed; a visitor's own data comes from the browser store.
// The `userId` parameters are kept for call-site compatibility and ignored.
import { CARDS, CATALOG_VERIFIED_AT, type CardSeed } from "./seed/cards";
import { ISSUERS, PROGRAMS, TRANSFERS } from "./seed/reference";
import { getState } from "./store";
import type {
  BankBonus,
  CatalogCard,
  CreditScore,
  Inquiry,
  Issuer,
  Player,
  PointBalance,
  Program,
  Redemption,
  Referral,
  SpendEntry,
  TransferPartner,
  UserCard,
} from "./types";

// ───────────── reference data ─────────────

const issuers: Issuer[] = ISSUERS.map((i) => ({
  id: i.id,
  name: i.name,
  short_name: i.short,
  color: i.color,
  website: i.website,
  rule_scope: i.scope,
  rule_months: i.months,
  rule_summary: i.rule,
  tips: i.tips,
  clock_starts: i.clock_starts,
  counts_product_switch: i.counts_product_switch,
  household_scope: i.household_scope,
  source_url: i.source_url,
  last_verified: i.last_verified,
  confidence: i.confidence,
})).sort((a, b) => a.name.localeCompare(b.name));

const programs: Program[] = PROGRAMS.map((p) => ({
  id: p.id,
  name: p.name,
  short_name: p.short,
  kind: p.kind,
  cpp: p.cpp,
  transferable: p.transferable,
  description: p.description,
})).sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));

const transfers: TransferPartner[] = TRANSFERS.map((t) => ({
  from_program: t.from,
  to_program: t.to,
  ratio: t.ratio,
  ratio_label: t.label,
  notes: t.notes ?? null,
})).sort((a, b) => a.from_program.localeCompare(b.from_program) || b.ratio - a.ratio);

function toCatalogCard(card: CardSeed): CatalogCard {
  const issuer = ISSUERS.find((i) => i.id === card.issuer)!;
  const primary = card.bonus.tiers.find((t) => t.spend > 0 && t.from === undefined);
  return {
    slug: card.slug,
    name: card.name,
    issuer_id: card.issuer,
    network: card.network,
    tier: card.tier ?? null,
    kind: card.kind,
    is_charge: !!card.charge,
    annual_fee: card.fee,
    first_year_waived: !!card.feeWaived,
    fee_note: card.feeNote ?? null,
    program_id: card.program,
    bonus_points: card.bonus.tiers.reduce((s, t) => s + t.points, 0),
    bonus_summary: card.bonus.summary,
    bonus_tiers: card.bonus.tiers,
    min_spend: primary?.spend ?? 0,
    spend_days: primary?.days ?? 0,
    earn_rates: card.earn,
    base_rate: card.base,
    earn_note: card.earnNote ?? null,
    fx_fee: card.fx,
    min_personal_income: card.income?.[0] ?? null,
    min_household_income: card.income?.[1] ?? null,
    perks: card.perks,
    best_for: card.bestFor,
    family: card.family ?? null,
    aeroplan_tier: card.aeroplanTier ?? null,
    churn_scope: card.scope ?? issuer.scope,
    churn_months: card.months !== undefined ? card.months : issuer.months,
    art_from: card.art[0],
    art_to: card.art[1],
    offer_expires: card.expires ?? null,
    verified_at: CATALOG_VERIFIED_AT,
  };
}

const catalog: CatalogCard[] = CARDS.map(toCatalogCard).sort((a, b) => a.name.localeCompare(b.name));
const catalogMap = new Map(catalog.map((c) => [c.slug, c]));

export const getIssuers = (): Issuer[] => issuers;
export const getIssuerMap = (): Map<string, Issuer> => new Map(issuers.map((i) => [i.id, i]));
export const getPrograms = (): Program[] => programs;
export const getProgramMap = (): Map<string, Program> => new Map(programs.map((p) => [p.id, p]));
export const getTransferPartners = (): TransferPartner[] => transfers;
export const getCatalog = (): CatalogCard[] => catalog;
export const getCatalogMap = (): Map<string, CatalogCard> => catalogMap;
export const getCatalogCard = (slug: string): CatalogCard | null => catalogMap.get(slug) ?? null;

// ───────────── valuations ─────────────

export function getValuationOverrides(_userId?: number): Map<string, number> {
  return new Map(Object.entries(getState().valuations));
}

/** Cents-per-point for every program, with the user's overrides applied. */
export function getValuations(userId?: number): Map<string, number> {
  const values = new Map(programs.map((p) => [p.id, p.cpp]));
  getValuationOverrides(userId).forEach((cpp, id) => values.set(id, cpp));
  return values;
}

// ───────────── user data ─────────────

const desc = (a: string, b: string) => (a < b ? 1 : a > b ? -1 : 0);

export function getPlayers(_userId?: number): Player[] {
  return [...getState().players].sort((a, b) => a.id - b.id);
}

export function getUserCards(_userId?: number): UserCard[] {
  const key = (c: UserCard) => c.approved_date ?? c.applied_date ?? c.planned_for ?? c.created_at;
  return [...getState().cards].sort((a, b) => desc(key(a), key(b)) || b.id - a.id);
}

export function getUserCard(_userId: number, id: number): UserCard | null {
  return getState().cards.find((c) => c.id === id) ?? null;
}

export function getSpendEntries(): SpendEntry[] {
  return getState().spend;
}

export function getInquiries(_userId?: number): Inquiry[] {
  return [...getState().inquiries].sort((a, b) => desc(a.date, b.date) || b.id - a.id);
}

export function getCreditScores(_userId?: number): CreditScore[] {
  return [...getState().scores].sort((a, b) => -desc(a.date, b.date) || a.id - b.id);
}

export function getPointBalanceHistory(_userId?: number): PointBalance[] {
  return [...getState().balances].sort((a, b) => -desc(a.as_of, b.as_of) || a.id - b.id);
}

/** The most recent balance for each (player, program) pair. */
export function getLatestBalances(userId?: number): PointBalance[] {
  const latest = new Map<string, PointBalance>();
  for (const b of getPointBalanceHistory(userId)) latest.set(`${b.player_id}:${b.program_id}`, b);
  return [...latest.values()];
}

export function getRedemptions(_userId?: number): Redemption[] {
  return [...getState().redemptions].sort((a, b) => desc(a.date, b.date) || b.id - a.id);
}

export function getReferrals(_userId?: number): Referral[] {
  return [...getState().referrals].sort((a, b) => desc(a.date, b.date) || b.id - a.id);
}

export function getBankBonuses(_userId?: number): BankBonus[] {
  return [...getState().bankBonuses].sort(
    (a, b) => Number(!!a.closed_date) - Number(!!b.closed_date) || desc(a.opened_date ?? "", b.opened_date ?? "") || b.id - a.id
  );
}
