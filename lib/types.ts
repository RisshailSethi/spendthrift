import type { BonusTier, CategoryKey, EarnRate } from "./seed/cards";
import type { ClockStart, ProgramKind, RuleConfidence, RuleScope, VelocityRule } from "./seed/reference";

export type { BonusTier, CategoryKey, ClockStart, EarnRate, ProgramKind, RuleConfidence, RuleScope, VelocityRule };

export type Network = "visa" | "mastercard" | "amex";
export type CardKind = "personal" | "business";
export type CardStatus = "planned" | "pending" | "active" | "closed" | "denied";

export interface Issuer {
  id: string;
  name: string;
  short_name: string;
  color: string;
  website: string | null;
  rule_scope: RuleScope;
  rule_months: number | null;
  rule_summary: string;
  tips: string[];
  clock_starts: ClockStart;
  counts_product_switch: boolean;
  household_scope: boolean;
  source_url: string | null;
  last_verified: string | null;
  confidence: RuleConfidence;
}

export interface Program {
  id: string;
  name: string;
  short_name: string;
  kind: ProgramKind;
  cpp: number;
  transferable: boolean;
  description: string | null;
}

export interface TransferPartner {
  from_program: string;
  to_program: string;
  ratio: number;
  ratio_label: string;
  notes: string | null;
}

export interface CatalogCard {
  slug: string;
  name: string;
  issuer_id: string;
  network: Network;
  tier: string | null;
  kind: CardKind;
  is_charge: boolean;
  annual_fee: number;
  first_year_waived: boolean;
  fee_note: string | null;
  program_id: string;
  bonus_points: number;
  bonus_summary: string;
  bonus_tiers: BonusTier[];
  min_spend: number;
  spend_days: number;
  earn_rates: EarnRate[];
  base_rate: number;
  earn_note: string | null;
  fx_fee: number;
  min_personal_income: number | null;
  min_household_income: number | null;
  perks: string[];
  best_for: string | null;
  family: string | null;
  aeroplan_tier: string | null;
  churn_scope: RuleScope;
  churn_months: number | null;
  art_from: string;
  art_to: string;
  offer_expires: string | null;
  verified_at: string;
}

export interface User {
  id: number;
  email: string;
  name: string;
  created_at: string;
}

export interface Player {
  id: number;
  user_id: number;
  name: string;
  income: number | null;
  /** Typical monthly card spend, used by the next-card planner. Optional. */
  monthly_spend: number | null;
}

export type MilestoneStatus = "pending" | "posted" | "missed";

export interface Milestone {
  points: number;
  spend: number;
  deadline: string | null;
  /** Days after approval, when the milestone came from a catalog offer (lets deadlines follow the approval date). */
  days?: number | null;
  /** For timed windows ("spend $500 in your 13th month"): when the window opens. `spend` is then the spend inside the window. */
  opens?: string | null;
  /** Days after approval when the window opens. */
  from?: number | null;
  note?: string | null;
  status: MilestoneStatus;
  posted_date?: string | null;
}

export interface UserCard {
  id: number;
  user_id: number;
  player_id: number | null;
  catalog_slug: string | null;
  name: string;
  issuer_id: string | null;
  issuer_name: string;
  network: Network | null;
  kind: CardKind;
  program_id: string | null;
  status: CardStatus;
  applied_date: string | null;
  approved_date: string | null;
  closed_date: string | null;
  planned_for: string | null;
  credit_limit: number | null;
  annual_fee: number;
  first_year_waived: boolean;
  statement_day: number | null;
  fx_fee: number | null;
  milestones: Milestone[];
  bonus_received_date: string | null;
  bonus_value_override: number | null;
  referral_used: boolean;
  application_source: string | null;
  retention_offers: RetentionOffer[];
  /** Product switches, oldest first. `catalog_slug` is always the current product. */
  product_changes: ProductChange[];
  denial_reason: string | null;
  nexus_credit_used: string | null;
  last_used_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type SpendSource = "manual" | "csv";

/** One purchase (or adjustment) counted toward a card's welcome bonus. */
export interface SpendEntry {
  id: number;
  user_card_id: number;
  date: string;
  amount: number;
  note: string | null;
  source: SpendSource;
}

export interface RetentionOffer {
  date: string;
  offer: string;
  accepted: boolean;
}

export interface ProductChange {
  date: string;
  /** Catalog slug before the switch (null for a card that wasn't in the catalog). */
  from_slug: string | null;
  to_slug: string;
}

export interface Inquiry {
  id: number;
  user_id: number;
  player_id: number | null;
  user_card_id: number | null;
  lender: string;
  reason: string | null;
  date: string;
  equifax: boolean;
  transunion: boolean;
}

export interface CreditScore {
  id: number;
  player_id: number | null;
  date: string;
  equifax: number | null;
  transunion: number | null;
  source: string | null;
}

export interface PointBalance {
  id: number;
  player_id: number | null;
  program_id: string;
  balance: number;
  as_of: string;
}

export interface Redemption {
  id: number;
  player_id: number | null;
  program_id: string;
  date: string;
  description: string;
  points: number;
  fees: number;
  cash_price: number;
  notes: string | null;
}

export interface Referral {
  id: number;
  player_id: number | null;
  user_card_id: number | null;
  card_name: string;
  referred_name: string | null;
  date: string;
  points: number;
  program_id: string | null;
  notes: string | null;
}

export interface BankBonus {
  id: number;
  player_id: number | null;
  bank: string;
  account_name: string | null;
  opened_date: string | null;
  bonus_amount: number;
  requirements: string | null;
  deposit_required: number | null;
  requirement_deadline: string | null;
  bonus_received_date: string | null;
  keep_open_until: string | null;
  closed_date: string | null;
  monthly_fee: number | null;
  link: string | null;
  notes: string | null;
}

/** State returned by server actions used with useFormState. */
export interface ActionState {
  ok?: boolean;
  error?: string;
  message?: string;
}
