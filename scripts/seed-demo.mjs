// Creates (or recreates) a demo account filled with sample data, so you can
// explore every SpendThrift page without entering your own cards first.
//
//   npm run demo
//
// Demo login:  demo@spendthrift.test  /  demo-pass-2026
//
// Run `npm run dev` at least once first so the database and card catalog exist.

import { DatabaseSync } from "node:sqlite";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const DEMO_EMAIL = "demo@spendthrift.test";
const DEMO_PASSWORD = "demo-pass-2026";

const dbPath = process.env.SPENDTHRIFT_DB ?? path.join(process.cwd(), "data", "spendthrift.db");
if (!fs.existsSync(dbPath)) {
  console.error(`No database at ${dbPath}. Start the app once with "npm run dev", then run this again.`);
  process.exit(1);
}
const db = new DatabaseSync(dbPath);
db.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");

const hasCatalog = db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'catalog_cards'").get().n;
if (!hasCatalog) {
  console.error('The card catalog is missing. Start the app once with "npm run dev", then run this again.');
  process.exit(1);
}

// ── helpers ──────────────────────────────────────────────
const DAY = 86_400_000;
const now = new Date();
const todayUTC = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const daysAgo = (n) => iso(todayUTC - n * DAY);
const addDays = (d, n) => iso(Date.parse(`${d}T00:00:00Z`) + n * DAY);
const monthsAgo = (n) => {
  const d = new Date(todayUTC);
  d.setUTCMonth(d.getUTCMonth() - n);
  return iso(d.getTime());
};

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

const catalog = new Map(
  db.prepare("SELECT * FROM catalog_cards").all().map((c) => [c.slug, { ...c, bonus_tiers: JSON.parse(c.bonus_tiers) }])
);
const issuers = new Map(db.prepare("SELECT id, name FROM issuers").all().map((i) => [i.id, i.name]));

/** statuses: array of "posted" | "pending" | "missed" for each catalog tier */
function milestones(slug, approved, statuses = []) {
  const card = catalog.get(slug);
  return card.bonus_tiers.map((t, i) => ({
    points: t.points,
    spend: t.spend,
    deadline: approved ? addDays(approved, t.days) : null,
    days: t.days,
    opens: approved && t.from !== undefined ? addDays(approved, t.from) : null,
    from: t.from ?? null,
    note: t.note ?? null,
    status: statuses[i] ?? "pending",
    posted_date:
      statuses[i] === "posted" && approved
        ? [addDays(approved, Math.min(t.days, 45)), daysAgo(1)].sort()[0]
        : null,
  }));
}

// ── reset the demo user ──────────────────────────────────
db.exec("BEGIN");
try {
  db.prepare("DELETE FROM users WHERE email = ?").run(DEMO_EMAIL);
  const userId = Number(
    db.prepare("INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)").run(DEMO_EMAIL, "Alex Martin", hashPassword(DEMO_PASSWORD))
      .lastInsertRowid
  );
  const addPlayer = db.prepare("INSERT INTO players (user_id, name, income) VALUES (?, ?, ?)");
  const alex = Number(addPlayer.run(userId, "Alex", 95000).lastInsertRowid);
  const jordan = Number(addPlayer.run(userId, "Jordan", 82000).lastInsertRowid);

  const insertCard = db.prepare(`
    INSERT INTO user_cards (user_id, player_id, catalog_slug, name, issuer_id, issuer_name, network, kind, program_id, status,
      applied_date, approved_date, closed_date, planned_for, credit_limit, annual_fee, first_year_waived, statement_day, fx_fee,
      milestones, spend_progress, bonus_received_date, referral_used, application_source, retention_offers, product_change,
      denial_reason, notes)
    VALUES (@user_id, @player_id, @catalog_slug, @name, @issuer_id, @issuer_name, @network, @kind, @program_id, @status,
      @applied_date, @approved_date, @closed_date, @planned_for, @credit_limit, @annual_fee, @first_year_waived, @statement_day, @fx_fee,
      @milestones, @spend_progress, @bonus_received_date, @referral_used, @application_source, @retention_offers, @product_change,
      @denial_reason, @notes)`);

  function card(slug, player, fields) {
    const c = catalog.get(slug);
    const row = {
      user_id: userId,
      player_id: player,
      catalog_slug: slug,
      name: c.name,
      issuer_id: c.issuer_id,
      issuer_name: issuers.get(c.issuer_id),
      network: c.network,
      kind: c.kind,
      program_id: c.program_id,
      status: "active",
      applied_date: null,
      approved_date: null,
      closed_date: null,
      planned_for: null,
      credit_limit: null,
      annual_fee: c.annual_fee,
      first_year_waived: c.first_year_waived,
      statement_day: null,
      fx_fee: c.fx_fee,
      milestones: "[]",
      spend_progress: 0,
      bonus_received_date: null,
      referral_used: 0,
      application_source: null,
      retention_offers: null,
      product_change: null,
      denial_reason: null,
      notes: null,
      ...fields,
    };
    row.milestones = JSON.stringify(fields.milestones ?? []);
    return Number(insertCard.run(row).lastInsertRowid);
  }

  const inquiry = db.prepare(
    "INSERT INTO inquiries (user_id, player_id, user_card_id, lender, reason, date, equifax, transunion) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  );

  // Alex — TD Aeroplan Visa Infinite, mid-bonus
  let approved = daysAgo(52);
  let id = card("td-aeroplan-visa-infinite", alex, {
    applied_date: addDays(approved, -2),
    approved_date: approved,
    credit_limit: 12000,
    statement_day: 14,
    milestones: milestones("td-aeroplan-visa-infinite", approved, ["posted"]),
    spend_progress: 2240,
    application_source: "Public offer",
  });
  inquiry.run(userId, alex, id, "TD", "Credit card application: TD Aeroplan Visa Infinite Card", addDays(approved, -2), 1, 1);

  // Alex — Amex Cobalt, monthly bonus running
  approved = monthsAgo(7);
  id = card("amex-cobalt", alex, {
    applied_date: approved,
    approved_date: approved,
    credit_limit: 15000,
    statement_day: 3,
    milestones: milestones("amex-cobalt", approved),
    spend_progress: 5650,
    referral_used: 1,
    application_source: "Jordan's referral link",
  });
  inquiry.run(userId, alex, id, "American Express", "Credit card application: American Express Cobalt Card", approved, 1, 0);

  // Alex — Amex Platinum, fee coming up soon
  approved = addDays(daysAgo(365), 18);
  id = card("amex-platinum", alex, {
    applied_date: approved,
    approved_date: approved,
    milestones: milestones("amex-platinum", approved, ["posted"]),
    spend_progress: 10850,
    retention_offers: "Plan to call before the fee posts and ask about a retention offer.",
  });
  inquiry.run(userId, alex, id, "American Express", "Credit card application: The Platinum Card", approved, 1, 0);

  // Alex — Scotiabank Gold Amex, closed after the bonus
  approved = monthsAgo(26);
  card("scotiabank-gold-amex", alex, {
    status: "closed",
    applied_date: approved,
    approved_date: approved,
    closed_date: monthsAgo(13),
    credit_limit: 8000,
    milestones: milestones("scotiabank-gold-amex", approved, ["posted", "posted"]),
    spend_progress: 8100,
    bonus_received_date: addDays(approved, 120),
  });

  // Alex — RBC Avion Visa Infinite, closed and eligible again
  approved = monthsAgo(30);
  card("rbc-avion-visa-infinite", alex, {
    status: "closed",
    applied_date: approved,
    approved_date: approved,
    closed_date: monthsAgo(16),
    credit_limit: 10000,
    milestones: milestones("rbc-avion-visa-infinite", approved, ["posted", "posted", "posted"]),
    spend_progress: 6000,
    bonus_received_date: addDays(approved, 400),
    product_change: null,
  });

  // Alex — MBNA denied
  const deniedOn = monthsAgo(5);
  id = card("mbna-rewards-world-elite", alex, {
    status: "denied",
    applied_date: deniedOn,
    denial_reason: "Too many recent credit applications",
    milestones: milestones("mbna-rewards-world-elite", null),
  });
  inquiry.run(userId, alex, id, "MBNA", "Credit card application: MBNA Rewards World Elite Mastercard", deniedOn, 0, 1);

  // Jordan — Marriott Bonvoy Amex keeper
  approved = addDays(monthsAgo(36), 30);
  card("amex-marriott-bonvoy", jordan, {
    applied_date: approved,
    approved_date: approved,
    credit_limit: 9000,
    milestones: milestones("amex-marriott-bonvoy", approved, ["posted", "posted"]),
    spend_progress: 3600,
    bonus_received_date: addDays(approved, 400),
    notes: "Keeper: the anniversary free night covers the fee.",
  });

  // Jordan — BMO eclipse pending
  const appliedBmo = daysAgo(9);
  id = card("bmo-eclipse-visa-infinite", jordan, {
    status: "pending",
    applied_date: appliedBmo,
    milestones: milestones("bmo-eclipse-visa-infinite", appliedBmo),
  });
  inquiry.run(userId, jordan, id, "BMO", "Credit card application: BMO eclipse Visa Infinite Card", appliedBmo, 0, 1);

  // Jordan — CIBC Aeroplan planned
  const next = new Date(todayUTC);
  next.setUTCMonth(next.getUTCMonth() + 1);
  card("cibc-aeroplan-visa-infinite", jordan, {
    status: "planned",
    planned_for: iso(next.getTime()).slice(0, 7),
    milestones: milestones("cibc-aeroplan-visa-infinite", null),
  });

  // Other inquiries
  inquiry.run(userId, alex, null, "Honda Financial", "Car loan", monthsAgo(15), 1, 1);

  // Credit scores: monthly for Alex, a few for Jordan
  const score = db.prepare("INSERT INTO credit_scores (user_id, player_id, date, equifax, transunion, source) VALUES (?, ?, ?, ?, ?, ?)");
  const eq = [752, 758, 761, 755, 763, 770, 768, 774, 779, 776, 781, 786];
  const tu = [741, 744, 750, 747, 752, 756, 760, 758, 765, 769, 767, 772];
  eq.forEach((v, i) => score.run(userId, alex, monthsAgo(11 - i), v, tu[i], i % 2 ? "Borrowell" : "Credit Karma"));
  [790, 794, 801].forEach((v, i) => score.run(userId, jordan, monthsAgo(4 - i * 2), v, v - 12, "Bank app"));

  // Points balances with history
  const balance = db.prepare("INSERT INTO point_balances (user_id, player_id, program_id, balance, as_of) VALUES (?, ?, ?, ?, ?)");
  [
    [alex, "aeroplan", [22000, 31000, 46500, 61000]],
    [alex, "amex-mr", [70000, 74200, 78900, 84300]],
    [alex, "amex-mr-select", [8000, 14500, 21200, 27900]],
    [alex, "scene", [65000, 65000, 41000, 41000]],
    [alex, "avion", [12000, 12000, 12000, 12000]],
    [jordan, "marriott", [52000, 58000, 64500, 71800]],
  ].forEach(([player, program, values]) => values.forEach((v, i) => balance.run(userId, player, program, v, monthsAgo((3 - i) * 2))));

  // Redemptions
  const redemption = db.prepare(
    "INSERT INTO redemptions (user_id, player_id, program_id, date, description, points, fees, cash_price, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );
  redemption.run(userId, alex, "aeroplan", monthsAgo(9), "Toronto to Rome return, economy", 60000, 182.4, 1385, null);
  redemption.run(userId, alex, "scene", monthsAgo(3), "Statement credit for a Calgary hotel", 24000, 0, 240, null);
  redemption.run(userId, jordan, "marriott", monthsAgo(6), "Two nights, Marriott Montréal Château Champlain", 50000, 0, 610, "Fifth night free not available on two nights");

  // Referrals
  const referral = db.prepare(
    "INSERT INTO referrals (user_id, player_id, user_card_id, card_name, referred_name, date, points, program_id, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );
  referral.run(userId, jordan, null, "American Express Cobalt Card", "Alex", monthsAgo(7), 10000, "amex-mr-select", "Household referral");
  referral.run(userId, alex, null, "The Platinum Card from American Express", "Sam", monthsAgo(2), 15000, "amex-mr", null);

  // Bank bonuses
  const bank = db.prepare(`INSERT INTO bank_bonuses (user_id, player_id, bank, account_name, opened_date, bonus_amount, requirements,
    deposit_required, requirement_deadline, bonus_received_date, keep_open_until, closed_date, monthly_fee, link, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  bank.run(userId, alex, "Tangerine", "No-Fee Chequing", monthsAgo(8), 250, "Set up a payroll deposit within 60 days", 0, addDays(monthsAgo(8), 60), monthsAgo(5), monthsAgo(1), null, 0, null, null);
  bank.run(userId, alex, "Scotiabank", "Preferred Package", daysAgo(50), 350, "Two of: payroll deposit, 2 pre-authorized payments, 2 online bill payments", 0, daysAgo(-10), null, daysAgo(-130), null, 16.95, null, "Fee waived with $4,000 minimum balance");
  bank.run(userId, jordan, "Simplii Financial", "No Fee Chequing", monthsAgo(14), 400, "Deposit $1,000 monthly for 4 months", 1000, monthsAgo(10), monthsAgo(9), monthsAgo(6), monthsAgo(5), 0, null, null);

  db.exec("COMMIT");
  console.log(`Demo account ready: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
} catch (err) {
  db.exec("ROLLBACK");
  throw err;
}
