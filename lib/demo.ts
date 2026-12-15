// Sample household (Alex + Jordan) so visitors can explore every page.
// Dates are relative to today so deadlines and alerts always look current.
import { milestonesFromCatalog } from "./calc";
import { getCatalogCard, getIssuerMap } from "./data";
import { addDays, addMonths, todayISO } from "./dates";
import { emptyData, newId, nowStamp, type AppData } from "./store";
import type { MilestoneStatus, UserCard } from "./types";

const SPEND_NOTES = ["Groceries", "Restaurant", "Gas", "Online order", "Phone bill", "Pharmacy"];

export function buildDemoData(): AppData {
  const today = todayISO();
  const daysAgo = (n: number) => addDays(today, -n);
  const monthsAgo = (n: number) => addMonths(today, -n);
  const d = emptyData("Alex");
  d.onboarded = true;
  d.players = [
    { id: 1, user_id: 1, name: "Alex", income: 95000, monthly_spend: 3000 },
    { id: 2, user_id: 1, name: "Jordan", income: 82000, monthly_spend: null },
  ];
  d.nextId = 3;
  const [alex, jordan] = [1, 2];
  const issuers = getIssuerMap();

  function milestones(slug: string, approved: string | null, statuses: MilestoneStatus[] = []) {
    return milestonesFromCatalog(getCatalogCard(slug)!, approved).map((m, i) => ({
      ...m,
      status: statuses[i] ?? "pending",
      posted_date:
        statuses[i] === "posted" && approved ? [addDays(approved, Math.min(m.days ?? 45, 45)), daysAgo(1)].sort()[0] : null,
    }));
  }

  function card(slug: string, player: number, fields: Partial<UserCard>): number {
    const c = getCatalogCard(slug)!;
    const cardId = newId(d);
    d.cards.push({
      id: cardId,
      user_id: 1,
      player_id: player,
      catalog_slug: slug,
      name: c.name,
      issuer_id: c.issuer_id,
      issuer_name: issuers.get(c.issuer_id)?.name ?? c.issuer_id,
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
      milestones: [],
      bonus_received_date: null,
      bonus_value_override: null,
      referral_used: false,
      application_source: null,
      retention_offers: [],
      product_changes: [],
      denial_reason: null,
      nexus_credit_used: null,
      last_used_date: null,
      notes: null,
      created_at: nowStamp(),
      updated_at: nowStamp(),
      ...fields,
    });
    return cardId;
  }

  /** Logs `total` as `parts` purchases spread evenly from `from` up to `to` (default: today). */
  function logSpend(cardId: number, total: number, from: string, parts: number, to = today) {
    const span = Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000));
    const each = Math.round((total / parts) * 100) / 100;
    for (let i = 0; i < parts; i += 1) {
      const amount = i === parts - 1 ? Math.round((total - each * (parts - 1)) * 100) / 100 : each;
      d.spend.push({
        id: newId(d),
        user_card_id: cardId,
        date: addDays(from, Math.round(((i + 1) * span) / (parts + 1))),
        amount,
        note: SPEND_NOTES[i % SPEND_NOTES.length],
        source: "manual",
      });
    }
  }

  function inquiry(player: number, cardId: number | null, lender: string, reason: string, date: string, eq: boolean, tu: boolean) {
    d.inquiries.push({ id: newId(d), user_id: 1, player_id: player, user_card_id: cardId, lender, reason, date, equifax: eq, transunion: tu });
  }

  let approved = daysAgo(52);
  let id = card("td-aeroplan-visa-infinite", alex, {
    applied_date: addDays(approved, -2),
    approved_date: approved,
    credit_limit: 12000,
    statement_day: 14,
    milestones: milestones("td-aeroplan-visa-infinite", approved, ["posted"]),
    application_source: "Public offer",
  });
  logSpend(id, 2240, approved, 6);
  inquiry(alex, id, "TD", "Credit card application: TD Aeroplan Visa Infinite Card", addDays(approved, -2), true, true);

  approved = monthsAgo(7);
  id = card("amex-cobalt", alex, {
    applied_date: approved,
    approved_date: approved,
    credit_limit: 15000,
    statement_day: 3,
    milestones: milestones("amex-cobalt", approved),
    referral_used: true,
    application_source: "Jordan's referral link",
  });
  logSpend(id, 5650, approved, 12);
  inquiry(alex, id, "American Express", "Credit card application: American Express Cobalt Card", approved, true, false);

  approved = addDays(daysAgo(365), 18);
  id = card("amex-platinum", alex, {
    applied_date: approved,
    approved_date: approved,
    milestones: milestones("amex-platinum", approved, ["posted"]),
    notes: "Plan to call before the fee posts and ask about a retention offer.",
  });
  logSpend(id, 10850, approved, 10, addDays(approved, 170));
  inquiry(alex, id, "American Express", "Credit card application: The Platinum Card", approved, true, false);

  approved = monthsAgo(26);
  id = card("scotiabank-gold-amex", alex, {
    status: "closed",
    applied_date: approved,
    approved_date: approved,
    closed_date: monthsAgo(13),
    credit_limit: 8000,
    milestones: milestones("scotiabank-gold-amex", approved, ["posted", "posted"]),
    bonus_received_date: addDays(approved, 120),
  });
  logSpend(id, 8100, approved, 8, addDays(approved, 300));

  approved = monthsAgo(30);
  id = card("rbc-avion-visa-infinite", alex, {
    status: "closed",
    applied_date: approved,
    approved_date: approved,
    closed_date: monthsAgo(16),
    credit_limit: 10000,
    milestones: milestones("rbc-avion-visa-infinite", approved, ["posted", "posted", "posted"]),
    bonus_received_date: addDays(approved, 400),
  });
  logSpend(id, 6000, approved, 6, addDays(approved, 380));

  const deniedOn = monthsAgo(5);
  id = card("mbna-rewards-world-elite", alex, {
    status: "denied",
    applied_date: deniedOn,
    denial_reason: "Too many recent credit applications",
    milestones: milestones("mbna-rewards-world-elite", null),
  });
  inquiry(alex, id, "MBNA", "Credit card application: MBNA Rewards World Elite Mastercard", deniedOn, false, true);

  approved = addDays(monthsAgo(36), 30);
  id = card("amex-marriott-bonvoy", jordan, {
    applied_date: approved,
    approved_date: approved,
    credit_limit: 9000,
    milestones: milestones("amex-marriott-bonvoy", approved, ["posted", "posted"]),
    bonus_received_date: addDays(approved, 400),
    retention_offers: [{ date: addDays(approved, 360), offer: "10,000 Bonvoy points after $1,000 spend in 3 months", accepted: true }],
    notes: "Keeper: the anniversary free night covers the fee.",
  });
  logSpend(id, 3600, approved, 4, addDays(approved, 90));

  const appliedBmo = daysAgo(9);
  id = card("bmo-eclipse-visa-infinite", jordan, {
    status: "pending",
    applied_date: appliedBmo,
    milestones: milestones("bmo-eclipse-visa-infinite", appliedBmo),
  });
  inquiry(jordan, id, "BMO", "Credit card application: BMO eclipse Visa Infinite Card", appliedBmo, false, true);

  card("cibc-aeroplan-visa-infinite", jordan, {
    status: "planned",
    planned_for: addMonths(today, 1).slice(0, 7),
    milestones: milestones("cibc-aeroplan-visa-infinite", null),
  });

  inquiry(alex, null, "Honda Financial", "Car loan", monthsAgo(15), true, true);

  const eq = [752, 758, 761, 755, 763, 770, 768, 774, 779, 776, 781, 786];
  const tu = [741, 744, 750, 747, 752, 756, 760, 758, 765, 769, 767, 772];
  eq.forEach((v, i) =>
    d.scores.push({ id: newId(d), player_id: alex, date: monthsAgo(11 - i), equifax: v, transunion: tu[i], source: i % 2 ? "Borrowell" : "Credit Karma" })
  );
  [790, 794, 801].forEach((v, i) =>
    d.scores.push({ id: newId(d), player_id: jordan, date: monthsAgo(4 - i * 2), equifax: v, transunion: v - 12, source: "Bank app" })
  );

  const history: [number, string, number[]][] = [
    [alex, "aeroplan", [22000, 31000, 46500, 61000]],
    [alex, "amex-mr", [70000, 74200, 78900, 84300]],
    [alex, "amex-mr-select", [8000, 14500, 21200, 27900]],
    [alex, "scene", [65000, 65000, 41000, 41000]],
    [alex, "avion", [12000, 12000, 12000, 12000]],
    [jordan, "marriott", [52000, 58000, 64500, 71800]],
  ];
  history.forEach(([player, program, values]) =>
    values.forEach((v, i) => d.balances.push({ id: newId(d), player_id: player, program_id: program, balance: v, as_of: monthsAgo((3 - i) * 2) }))
  );

  d.redemptions.push(
    { id: newId(d), player_id: alex, program_id: "aeroplan", date: monthsAgo(9), description: "Toronto to Rome return, economy", points: 60000, fees: 182.4, cash_price: 1385, notes: null },
    { id: newId(d), player_id: alex, program_id: "scene", date: monthsAgo(3), description: "Statement credit for a Calgary hotel", points: 24000, fees: 0, cash_price: 240, notes: null },
    { id: newId(d), player_id: jordan, program_id: "marriott", date: monthsAgo(6), description: "Two nights, Marriott Montréal Château Champlain", points: 50000, fees: 0, cash_price: 610, notes: null }
  );

  d.referrals.push(
    { id: newId(d), player_id: jordan, user_card_id: null, card_name: "American Express Cobalt Card", referred_name: "Alex", date: monthsAgo(7), points: 10000, program_id: "amex-mr-select", notes: "Household referral" },
    { id: newId(d), player_id: alex, user_card_id: null, card_name: "The Platinum Card from American Express", referred_name: "Sam", date: monthsAgo(2), points: 15000, program_id: "amex-mr", notes: null }
  );

  const bank = (b: Omit<AppData["bankBonuses"][number], "id">) => d.bankBonuses.push({ ...b, id: newId(d) });
  bank({ player_id: alex, bank: "Tangerine", account_name: "No-Fee Chequing", opened_date: monthsAgo(8), bonus_amount: 250, requirements: "Set up a payroll deposit within 60 days", deposit_required: 0, requirement_deadline: addDays(monthsAgo(8), 60), bonus_received_date: monthsAgo(5), keep_open_until: monthsAgo(1), closed_date: null, monthly_fee: 0, link: null, notes: null });
  bank({ player_id: alex, bank: "Scotiabank", account_name: "Preferred Package", opened_date: daysAgo(50), bonus_amount: 350, requirements: "Two of: payroll deposit, 2 pre-authorized payments, 2 online bill payments", deposit_required: 0, requirement_deadline: addDays(today, 10), bonus_received_date: null, keep_open_until: addDays(today, 130), closed_date: null, monthly_fee: 16.95, link: null, notes: "Fee waived with $4,000 minimum balance" });
  bank({ player_id: jordan, bank: "Simplii Financial", account_name: "No Fee Chequing", opened_date: monthsAgo(14), bonus_amount: 400, requirements: "Deposit $1,000 monthly for 4 months", deposit_required: 1000, requirement_deadline: monthsAgo(10), bonus_received_date: monthsAgo(9), keep_open_until: monthsAgo(6), closed_date: monthsAgo(5), monthly_fee: 0, link: null, notes: null });

  return d;
}
