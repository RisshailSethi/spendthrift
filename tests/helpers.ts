import type { CatalogCard, Issuer, Player, SpendEntry, UserCard } from "@/lib/types";

export const TODAY = "2026-12-15";

export function catalogCard(o: Partial<CatalogCard> & { slug: string }): CatalogCard {
  return {
    name: o.slug,
    issuer_id: "bank",
    network: "visa",
    tier: null,
    kind: "personal",
    is_charge: false,
    annual_fee: 0,
    first_year_waived: false,
    fee_note: null,
    program_id: "cash",
    bonus_points: 100000,
    bonus_summary: "",
    bonus_tiers: [{ points: 100000, spend: 3000, days: 90 }],
    min_spend: 3000,
    spend_days: 90,
    earn_rates: [],
    base_rate: 1,
    earn_note: null,
    fx_fee: 2.5,
    min_personal_income: null,
    min_household_income: null,
    perks: [],
    best_for: null,
    family: null,
    aeroplan_tier: null,
    churn_scope: "card",
    churn_months: 12,
    art_from: "#000",
    art_to: "#fff",
    offer_expires: null,
    verified_at: TODAY,
    ...o,
  };
}

export function issuer(o: Partial<Issuer> = {}): Issuer {
  return {
    id: "bank",
    name: "Test Bank",
    short_name: "TB",
    color: "#000",
    website: null,
    rule_scope: "card",
    rule_months: 12,
    rule_summary: "",
    tips: [],
    clock_starts: "latest_of_any",
    counts_product_switch: false,
    household_scope: false,
    source_url: null,
    last_verified: null,
    confidence: "unverified",
    ...o,
  };
}

let nextId = 1000;
export function userCard(o: Partial<UserCard> = {}): UserCard {
  return {
    id: nextId++,
    user_id: 1,
    player_id: 1,
    catalog_slug: null,
    name: o.catalog_slug ?? "Card",
    issuer_id: "bank",
    issuer_name: "Test Bank",
    network: "visa",
    kind: "personal",
    program_id: "cash",
    status: "active",
    applied_date: null,
    approved_date: null,
    closed_date: null,
    planned_for: null,
    credit_limit: null,
    annual_fee: 0,
    first_year_waived: false,
    statement_day: null,
    fx_fee: null,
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
    created_at: "2026-01-01 00:00:00",
    updated_at: "2026-01-01 00:00:00",
    ...o,
  };
}

export const player = (o: Partial<Player> = {}): Player => ({ id: 1, user_id: 1, name: "P1", income: null, monthly_spend: null, ...o });

export const entry = (cardId: number, date: string, amount: number): SpendEntry => ({
  id: nextId++,
  user_card_id: cardId,
  date,
  amount,
  note: null,
  source: "manual",
});

export const catalogMap = (...cards: CatalogCard[]) => new Map(cards.map((c) => [c.slug, c]));
