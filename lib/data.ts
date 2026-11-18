// Read-side data access. Writes live in each route's server actions.
import { db } from "./db";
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
  TransferPartner,
  UserCard,
} from "./types";

type Row = Record<string, unknown>;

function json<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string") return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

const bool = (value: unknown) => value === 1 || value === true;

function all(sql: string, ...params: (string | number | null)[]): Row[] {
  return db().prepare(sql).all(...params) as Row[];
}

function one(sql: string, ...params: (string | number | null)[]): Row | undefined {
  return db().prepare(sql).get(...params) as Row | undefined;
}

// ───────────── reference data ─────────────

function toIssuer(r: Row): Issuer {
  return { ...(r as unknown as Issuer), tips: json<string[]>(r.tips, []) };
}

export function getIssuers(): Issuer[] {
  return all("SELECT * FROM issuers ORDER BY name").map(toIssuer);
}

export function getIssuerMap(): Map<string, Issuer> {
  return new Map(getIssuers().map((i) => [i.id, i]));
}

function toProgram(r: Row): Program {
  return { ...(r as unknown as Program), transferable: bool(r.transferable) };
}

export function getPrograms(): Program[] {
  return all("SELECT * FROM programs ORDER BY kind, name").map(toProgram);
}

export function getProgramMap(): Map<string, Program> {
  return new Map(getPrograms().map((p) => [p.id, p]));
}

export function getTransferPartners(): TransferPartner[] {
  return all("SELECT * FROM transfer_partners ORDER BY from_program, ratio DESC").map(
    (r) => ({ ...r }) as unknown as TransferPartner
  );
}

function toCatalogCard(r: Row): CatalogCard {
  return {
    ...(r as unknown as CatalogCard),
    is_charge: bool(r.is_charge),
    first_year_waived: bool(r.first_year_waived),
    bonus_tiers: json(r.bonus_tiers, []),
    earn_rates: json(r.earn_rates, []),
    perks: json(r.perks, []),
  };
}

export function getCatalog(): CatalogCard[] {
  return all("SELECT * FROM catalog_cards WHERE is_active = 1 ORDER BY name").map(toCatalogCard);
}

export function getCatalogMap(): Map<string, CatalogCard> {
  return new Map(getCatalog().map((c) => [c.slug, c]));
}

export function getCatalogCard(slug: string): CatalogCard | null {
  const row = one("SELECT * FROM catalog_cards WHERE slug = ? AND is_active = 1", slug);
  return row ? toCatalogCard(row) : null;
}

// ───────────── valuations ─────────────

export function getValuationOverrides(userId: number): Map<string, number> {
  const rows = all("SELECT program_id, cpp FROM user_valuations WHERE user_id = ?", userId);
  return new Map(rows.map((r) => [String(r.program_id), Number(r.cpp)]));
}

/** Cents-per-point for every program, with the user's overrides applied. */
export function getValuations(userId: number): Map<string, number> {
  const values = new Map(getPrograms().map((p) => [p.id, p.cpp]));
  getValuationOverrides(userId).forEach((cpp, id) => values.set(id, cpp));
  return values;
}

// ───────────── user data ─────────────

export function getPlayers(userId: number): Player[] {
  return all("SELECT id, user_id, name, income FROM players WHERE user_id = ? ORDER BY id", userId).map(
    (r) => ({ ...r }) as unknown as Player
  );
}

function toUserCard(r: Row): UserCard {
  return {
    ...(r as unknown as UserCard),
    first_year_waived: bool(r.first_year_waived),
    referral_used: bool(r.referral_used),
    milestones: json(r.milestones, []),
  };
}

export function getUserCards(userId: number): UserCard[] {
  return all(
    `SELECT * FROM user_cards WHERE user_id = ?
     ORDER BY COALESCE(approved_date, applied_date, planned_for, created_at) DESC, id DESC`,
    userId
  ).map(toUserCard);
}

export function getUserCard(userId: number, id: number): UserCard | null {
  const row = one("SELECT * FROM user_cards WHERE user_id = ? AND id = ?", userId, id);
  return row ? toUserCard(row) : null;
}

export function getInquiries(userId: number): Inquiry[] {
  return all("SELECT * FROM inquiries WHERE user_id = ? ORDER BY date DESC, id DESC", userId).map((r) => ({
    ...(r as unknown as Inquiry),
    equifax: bool(r.equifax),
    transunion: bool(r.transunion),
  }));
}

export function getCreditScores(userId: number): CreditScore[] {
  return all("SELECT * FROM credit_scores WHERE user_id = ? ORDER BY date ASC, id ASC", userId).map(
    (r) => ({ ...r }) as unknown as CreditScore
  );
}

export function getPointBalanceHistory(userId: number): PointBalance[] {
  return all("SELECT * FROM point_balances WHERE user_id = ? ORDER BY as_of ASC, id ASC", userId).map(
    (r) => ({ ...r }) as unknown as PointBalance
  );
}

/** The most recent balance for each (player, program) pair. */
export function getLatestBalances(userId: number): PointBalance[] {
  const latest = new Map<string, PointBalance>();
  for (const b of getPointBalanceHistory(userId)) latest.set(`${b.player_id}:${b.program_id}`, b);
  return [...latest.values()];
}

export function getRedemptions(userId: number): Redemption[] {
  return all("SELECT * FROM redemptions WHERE user_id = ? ORDER BY date DESC, id DESC", userId).map(
    (r) => ({ ...r }) as unknown as Redemption
  );
}

export function getReferrals(userId: number): Referral[] {
  return all("SELECT * FROM referrals WHERE user_id = ? ORDER BY date DESC, id DESC", userId).map(
    (r) => ({ ...r }) as unknown as Referral
  );
}

export function getBankBonuses(userId: number): BankBonus[] {
  return all(
    "SELECT * FROM bank_bonuses WHERE user_id = ? ORDER BY closed_date IS NOT NULL, COALESCE(opened_date, created_at) DESC",
    userId
  ).map((r) => ({ ...r }) as unknown as BankBonus);
}
