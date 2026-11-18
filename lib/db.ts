import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { CARDS, CATALOG_VERIFIED_AT, type CardSeed } from "./seed/cards";
import { ISSUERS, PROGRAMS, TRANSFERS } from "./seed/reference";

/** Bump when the seed files change so existing databases pick up the new reference data. */
const SEED_VERSION = "2026-11-12.2";

const DB_PATH = process.env.SPENDTHRIFT_DB ?? path.join(process.cwd(), "data", "spendthrift.db");

declare global {
  // eslint-disable-next-line no-var
  var __spendthriftDb: DatabaseSync | undefined;
  // eslint-disable-next-line no-var
  var __spendthriftSeeded: string | undefined;
}

export function db(): DatabaseSync {
  if (!globalThis.__spendthriftDb) {
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    const conn = new DatabaseSync(DB_PATH);
    conn.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
    migrate(conn);
    globalThis.__spendthriftDb = conn;
  }
  // Re-check on each call (cheap) so edited seed data applies without a restart in dev.
  if (globalThis.__spendthriftSeeded !== SEED_VERSION) {
    seed(globalThis.__spendthriftDb);
    globalThis.__spendthriftSeeded = SEED_VERSION;
  }
  return globalThis.__spendthriftDb;
}

/** Runs `fn` inside a transaction, rolling back if it throws. */
export function tx<T>(fn: () => T): T {
  const conn = db();
  conn.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    conn.exec("COMMIT");
    return result;
  } catch (err) {
    conn.exec("ROLLBACK");
    throw err;
  }
}

const MIGRATIONS: string[] = [
  `
  CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);

  CREATE TABLE issuers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    short_name TEXT NOT NULL,
    color TEXT NOT NULL,
    website TEXT,
    rule_scope TEXT NOT NULL,
    rule_months INTEGER,
    rule_summary TEXT NOT NULL,
    tips TEXT NOT NULL DEFAULT '[]'
  );

  CREATE TABLE programs (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    short_name TEXT NOT NULL,
    kind TEXT NOT NULL,
    cpp REAL NOT NULL,
    transferable INTEGER NOT NULL DEFAULT 0,
    description TEXT
  );

  CREATE TABLE transfer_partners (
    from_program TEXT NOT NULL REFERENCES programs(id),
    to_program TEXT NOT NULL REFERENCES programs(id),
    ratio REAL NOT NULL,
    ratio_label TEXT NOT NULL,
    notes TEXT,
    PRIMARY KEY (from_program, to_program)
  );

  CREATE TABLE catalog_cards (
    slug TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    issuer_id TEXT NOT NULL REFERENCES issuers(id),
    network TEXT NOT NULL,
    tier TEXT,
    kind TEXT NOT NULL,
    is_charge INTEGER NOT NULL DEFAULT 0,
    annual_fee REAL NOT NULL,
    first_year_waived INTEGER NOT NULL DEFAULT 0,
    fee_note TEXT,
    program_id TEXT NOT NULL REFERENCES programs(id),
    bonus_points INTEGER NOT NULL DEFAULT 0,
    bonus_summary TEXT NOT NULL,
    bonus_tiers TEXT NOT NULL DEFAULT '[]',
    min_spend REAL NOT NULL DEFAULT 0,
    spend_days INTEGER NOT NULL DEFAULT 0,
    earn_rates TEXT NOT NULL DEFAULT '[]',
    base_rate REAL NOT NULL DEFAULT 1,
    earn_note TEXT,
    fx_fee REAL NOT NULL DEFAULT 2.5,
    min_personal_income INTEGER,
    min_household_income INTEGER,
    perks TEXT NOT NULL DEFAULT '[]',
    best_for TEXT,
    family TEXT,
    aeroplan_tier TEXT,
    churn_scope TEXT NOT NULL,
    churn_months INTEGER,
    art_from TEXT NOT NULL,
    art_to TEXT NOT NULL,
    offer_expires TEXT,
    verified_at TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE sessions (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE players (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    income INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE user_cards (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    player_id INTEGER REFERENCES players(id) ON DELETE SET NULL,
    catalog_slug TEXT,
    name TEXT NOT NULL,
    issuer_id TEXT,
    issuer_name TEXT NOT NULL,
    network TEXT,
    kind TEXT NOT NULL DEFAULT 'personal',
    program_id TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    applied_date TEXT,
    approved_date TEXT,
    closed_date TEXT,
    planned_for TEXT,
    credit_limit REAL,
    annual_fee REAL NOT NULL DEFAULT 0,
    first_year_waived INTEGER NOT NULL DEFAULT 0,
    statement_day INTEGER,
    fx_fee REAL,
    milestones TEXT NOT NULL DEFAULT '[]',
    spend_progress REAL NOT NULL DEFAULT 0,
    bonus_received_date TEXT,
    bonus_value_override REAL,
    referral_used INTEGER NOT NULL DEFAULT 0,
    application_source TEXT,
    retention_offers TEXT,
    product_change TEXT,
    denial_reason TEXT,
    nexus_credit_used TEXT,
    last_used_date TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_user_cards_user ON user_cards(user_id);

  CREATE TABLE inquiries (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    player_id INTEGER REFERENCES players(id) ON DELETE SET NULL,
    user_card_id INTEGER REFERENCES user_cards(id) ON DELETE SET NULL,
    lender TEXT NOT NULL,
    reason TEXT,
    date TEXT NOT NULL,
    equifax INTEGER NOT NULL DEFAULT 0,
    transunion INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_inquiries_user ON inquiries(user_id);

  CREATE TABLE credit_scores (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    player_id INTEGER REFERENCES players(id) ON DELETE SET NULL,
    date TEXT NOT NULL,
    equifax INTEGER,
    transunion INTEGER,
    source TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_scores_user ON credit_scores(user_id);

  CREATE TABLE point_balances (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    player_id INTEGER REFERENCES players(id) ON DELETE SET NULL,
    program_id TEXT NOT NULL,
    balance INTEGER NOT NULL,
    as_of TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_balances_user ON point_balances(user_id);

  CREATE TABLE user_valuations (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    program_id TEXT NOT NULL,
    cpp REAL NOT NULL,
    PRIMARY KEY (user_id, program_id)
  );

  CREATE TABLE redemptions (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    player_id INTEGER REFERENCES players(id) ON DELETE SET NULL,
    program_id TEXT NOT NULL,
    date TEXT NOT NULL,
    description TEXT NOT NULL,
    points INTEGER NOT NULL,
    fees REAL NOT NULL DEFAULT 0,
    cash_price REAL NOT NULL,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE referrals (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    player_id INTEGER REFERENCES players(id) ON DELETE SET NULL,
    user_card_id INTEGER REFERENCES user_cards(id) ON DELETE SET NULL,
    card_name TEXT NOT NULL,
    referred_name TEXT,
    date TEXT NOT NULL,
    points INTEGER NOT NULL DEFAULT 0,
    program_id TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE bank_bonuses (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    player_id INTEGER REFERENCES players(id) ON DELETE SET NULL,
    bank TEXT NOT NULL,
    account_name TEXT,
    opened_date TEXT,
    bonus_amount REAL NOT NULL DEFAULT 0,
    requirements TEXT,
    deposit_required REAL,
    requirement_deadline TEXT,
    bonus_received_date TEXT,
    keep_open_until TEXT,
    closed_date TEXT,
    monthly_fee REAL,
    link TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  `,
];

function userVersion(conn: DatabaseSync): number {
  return (conn.prepare("PRAGMA user_version").get() as { user_version: number }).user_version;
}

function migrate(conn: DatabaseSync) {
  while (userVersion(conn) < MIGRATIONS.length) {
    conn.exec("BEGIN IMMEDIATE");
    try {
      // Re-check under the write lock: another worker may have just migrated.
      const version = userVersion(conn);
      if (version < MIGRATIONS.length) {
        conn.exec(MIGRATIONS[version]);
        conn.exec(`PRAGMA user_version = ${version + 1}`);
      }
      conn.exec("COMMIT");
    } catch (err) {
      conn.exec("ROLLBACK");
      throw err;
    }
  }
}

function catalogRow(card: CardSeed) {
  const issuer = ISSUERS.find((i) => i.id === card.issuer);
  if (!issuer) throw new Error(`Unknown issuer ${card.issuer} for ${card.slug}`);
  if (!PROGRAMS.some((p) => p.id === card.program)) throw new Error(`Unknown program ${card.program} for ${card.slug}`);
  const bonusPoints = card.bonus.tiers.reduce((sum, t) => sum + t.points, 0);
  const primary = card.bonus.tiers.find((t) => t.spend > 0 && t.from === undefined);
  return {
    slug: card.slug,
    name: card.name,
    issuer_id: card.issuer,
    network: card.network,
    tier: card.tier ?? null,
    kind: card.kind,
    is_charge: card.charge ? 1 : 0,
    annual_fee: card.fee,
    first_year_waived: card.feeWaived ? 1 : 0,
    fee_note: card.feeNote ?? null,
    program_id: card.program,
    bonus_points: bonusPoints,
    bonus_summary: card.bonus.summary,
    bonus_tiers: JSON.stringify(card.bonus.tiers),
    min_spend: primary?.spend ?? 0,
    spend_days: primary?.days ?? 0,
    earn_rates: JSON.stringify(card.earn),
    base_rate: card.base,
    earn_note: card.earnNote ?? null,
    fx_fee: card.fx,
    min_personal_income: card.income?.[0] ?? null,
    min_household_income: card.income?.[1] ?? null,
    perks: JSON.stringify(card.perks),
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

function seed(conn: DatabaseSync) {
  const current = conn.prepare("SELECT value FROM meta WHERE key = 'seed_version'").get() as
    | { value: string }
    | undefined;
  if (current?.value === SEED_VERSION) return;

  conn.exec("BEGIN IMMEDIATE");
  try {
    // Re-check inside the write lock in case another worker just seeded.
    const again = conn.prepare("SELECT value FROM meta WHERE key = 'seed_version'").get() as
      | { value: string }
      | undefined;
    if (again?.value === SEED_VERSION) {
      conn.exec("COMMIT");
      return;
    }

    const upsertIssuer = conn.prepare(`
      INSERT INTO issuers (id, name, short_name, color, website, rule_scope, rule_months, rule_summary, tips)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name, short_name=excluded.short_name, color=excluded.color,
        website=excluded.website, rule_scope=excluded.rule_scope, rule_months=excluded.rule_months,
        rule_summary=excluded.rule_summary, tips=excluded.tips`);
    for (const i of ISSUERS) {
      upsertIssuer.run(i.id, i.name, i.short, i.color, i.website, i.scope, i.months, i.rule, JSON.stringify(i.tips));
    }

    const upsertProgram = conn.prepare(`
      INSERT INTO programs (id, name, short_name, kind, cpp, transferable, description)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name, short_name=excluded.short_name, kind=excluded.kind,
        cpp=excluded.cpp, transferable=excluded.transferable, description=excluded.description`);
    for (const p of PROGRAMS) {
      upsertProgram.run(p.id, p.name, p.short, p.kind, p.cpp, p.transferable ? 1 : 0, p.description);
    }

    conn.exec("DELETE FROM transfer_partners");
    const insertTransfer = conn.prepare(
      "INSERT INTO transfer_partners (from_program, to_program, ratio, ratio_label, notes) VALUES (?, ?, ?, ?, ?)"
    );
    for (const t of TRANSFERS) insertTransfer.run(t.from, t.to, t.ratio, t.label, t.notes ?? null);

    const columns = Object.keys(catalogRow(CARDS[0]));
    const upsertCard = conn.prepare(`
      INSERT INTO catalog_cards (${columns.join(", ")}, is_active)
      VALUES (${columns.map((c) => `@${c}`).join(", ")}, 1)
      ON CONFLICT(slug) DO UPDATE SET ${columns
        .filter((c) => c !== "slug")
        .map((c) => `${c}=excluded.${c}`)
        .join(", ")}, is_active=1`);
    conn.exec("UPDATE catalog_cards SET is_active = 0");
    for (const card of CARDS) upsertCard.run(catalogRow(card));

    conn
      .prepare("INSERT INTO meta (key, value) VALUES ('seed_version', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value")
      .run(SEED_VERSION);
    conn.exec("COMMIT");
  } catch (err) {
    conn.exec("ROLLBACK");
    throw err;
  }
}
