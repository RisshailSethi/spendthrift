// Reference data for Canadian rewards programs, issuers and point transfers.
// Valuations are in Canadian cents per point (Prince of Travel, Q2 2026), and
// each user can override them on the Points page.

export type ProgramKind = "bank" | "airline" | "hotel" | "cashback" | "retail";

export interface ProgramSeed {
  id: string;
  name: string;
  short: string;
  kind: ProgramKind;
  cpp: number;
  transferable: boolean;
  description: string;
}

export const PROGRAMS: ProgramSeed[] = [
  {
    id: "amex-mr",
    name: "American Express Membership Rewards",
    short: "Amex MR",
    kind: "bank",
    cpp: 2.2,
    transferable: true,
    description:
      "Earned on the Amex Gold, Platinum and business charge cards. Transfers 1:1 to Aeroplan, British Airways Avios and Flying Blue.",
  },
  {
    id: "amex-mr-select",
    name: "Amex Membership Rewards Select",
    short: "MR Select",
    kind: "bank",
    cpp: 2.0,
    transferable: true,
    description:
      "Earned on the Cobalt and Green cards. Transfers 1:1 to Aeroplan and Avios, and to Marriott Bonvoy and Hilton Honors.",
  },
  {
    id: "avion",
    name: "RBC Avion Rewards (Elite)",
    short: "RBC Avion",
    kind: "bank",
    cpp: 2.0,
    transferable: true,
    description:
      "Transfers 1:1 to British Airways Avios, Cathay Asia Miles and WestJet, and 10:7 to American AAdvantage. Frequent transfer bonuses.",
  },
  {
    id: "avion-premium",
    name: "RBC Avion Rewards (Premium)",
    short: "Avion Premium",
    kind: "bank",
    cpp: 1.0,
    transferable: true,
    description: "Earned on RBC ION cards. Converts 1:1 to WestJet points or redeems for travel.",
  },
  {
    id: "aventura",
    name: "CIBC Aventura",
    short: "Aventura",
    kind: "bank",
    cpp: 1.0,
    transferable: false,
    description: "Fixed-value travel points. Best used on CIBC's flight reward chart, where they can beat 1¢.",
  },
  {
    id: "td-rewards",
    name: "TD Rewards",
    short: "TD Rewards",
    kind: "bank",
    cpp: 0.5,
    transferable: false,
    description: "Worth the most on travel booked through Expedia for TD (200 points = $1).",
  },
  {
    id: "bmo-rewards",
    name: "BMO Rewards",
    short: "BMO Rewards",
    kind: "bank",
    cpp: 0.67,
    transferable: false,
    description: "Redeem toward travel at about 0.67¢ per point (150 points = $1).",
  },
  {
    id: "blue-rewards",
    name: "BMO Blue Rewards",
    short: "Blue Rewards",
    kind: "bank",
    cpp: 0.67,
    transferable: false,
    description: "Replaced BMO's AIR MILES cards on June 1, 2026 (1 AIR MILES Mile = 16 Blue Points).",
  },
  {
    id: "scene",
    name: "Scene+",
    short: "Scene+",
    kind: "bank",
    cpp: 1.0,
    transferable: false,
    description: "Worth 1¢ each toward travel charged to your card, Sobeys-family groceries, Cineplex and more.",
  },
  {
    id: "nbc",
    name: "National Bank À la carte Rewards",
    short: "NBC Rewards",
    kind: "bank",
    cpp: 1.0,
    transferable: false,
    description: "Fixed-value points worth 1¢ toward travel booked through National Bank.",
  },
  {
    id: "mbna",
    name: "MBNA Rewards",
    short: "MBNA Rewards",
    kind: "bank",
    cpp: 1.0,
    transferable: false,
    description: "Fixed-value points worth up to 1¢ toward travel.",
  },
  {
    id: "brim",
    name: "Brim Rewards",
    short: "Brim",
    kind: "bank",
    cpp: 1.0,
    transferable: false,
    description: "Points worth 1¢ toward any purchase on your Brim card.",
  },
  {
    id: "aeroplan",
    name: "Aeroplan",
    short: "Aeroplan",
    kind: "airline",
    cpp: 2.0,
    transferable: false,
    description:
      "Air Canada's program, with awards on Star Alliance partners. The most valuable currency for most Canadian churners.",
  },
  {
    id: "westjet",
    name: "WestJet Rewards",
    short: "WestJet",
    kind: "airline",
    cpp: 1.0,
    transferable: false,
    description: "Points worth about 1¢ each toward WestJet flights and vacations.",
  },
  {
    id: "viporter",
    name: "VIPorter",
    short: "VIPorter",
    kind: "airline",
    cpp: 1.5,
    transferable: false,
    description: "Porter Airlines' program, worth about 1.5¢ per point on Porter flights.",
  },
  {
    id: "avios",
    name: "British Airways Avios",
    short: "Avios",
    kind: "airline",
    cpp: 2.0,
    transferable: false,
    description: "Distance-based awards, great for short-haul Oneworld flights.",
  },
  {
    id: "flying-blue",
    name: "Air France-KLM Flying Blue",
    short: "Flying Blue",
    kind: "airline",
    cpp: 2.0,
    transferable: false,
    description: "SkyTeam program with monthly Promo Rewards discounts.",
  },
  {
    id: "asia-miles",
    name: "Cathay Asia Miles",
    short: "Asia Miles",
    kind: "airline",
    cpp: 1.5,
    transferable: false,
    description: "Oneworld program; strong for Cathay Pacific premium cabins.",
  },
  {
    id: "aadvantage",
    name: "American AAdvantage",
    short: "AAdvantage",
    kind: "airline",
    cpp: 1.9,
    transferable: false,
    description: "Oneworld program with no fuel surcharges on many partners.",
  },
  {
    id: "united",
    name: "United MileagePlus",
    short: "United",
    kind: "airline",
    cpp: 1.6,
    transferable: false,
    description: "Star Alliance program with no fuel surcharges.",
  },
  {
    id: "delta",
    name: "Delta SkyMiles",
    short: "SkyMiles",
    kind: "airline",
    cpp: 1.6,
    transferable: false,
    description: "SkyTeam program with dynamic award pricing.",
  },
  {
    id: "marriott",
    name: "Marriott Bonvoy",
    short: "Bonvoy",
    kind: "hotel",
    cpp: 0.8,
    transferable: true,
    description: "Hotel points that also transfer 3:1 to 30+ airlines (+5,000 bonus per 60,000 transferred).",
  },
  {
    id: "hilton",
    name: "Hilton Honors",
    short: "Hilton",
    kind: "hotel",
    cpp: 0.7,
    transferable: false,
    description: "Hotel points; the fifth award night is free on standard rooms.",
  },
  {
    id: "accor",
    name: "ALL – Accor Live Limitless",
    short: "ALL Accor",
    kind: "hotel",
    cpp: 3.0,
    transferable: false,
    description: "Fixed value: 2,000 points = €40 off a stay.",
  },
  {
    id: "pc-optimum",
    name: "PC Optimum",
    short: "PC Optimum",
    kind: "retail",
    cpp: 0.1,
    transferable: false,
    description: "10,000 points = $10 at Loblaw-family stores and Shoppers Drug Mart.",
  },
  {
    id: "cash",
    name: "Cash back",
    short: "Cash back",
    kind: "cashback",
    cpp: 1.0,
    transferable: false,
    description: "Statement credits or deposits. Tracked in cents, so earn rates read as a percentage.",
  },
];

export interface TransferSeed {
  from: string;
  to: string;
  /** destination units received per 1 source unit */
  ratio: number;
  label: string;
  notes?: string;
}

export const TRANSFERS: TransferSeed[] = [
  { from: "amex-mr", to: "aeroplan", ratio: 1, label: "1:1" },
  { from: "amex-mr", to: "avios", ratio: 1, label: "1:1" },
  { from: "amex-mr", to: "flying-blue", ratio: 1, label: "1:1", notes: "Improved to 1:1 in January 2026." },
  { from: "amex-mr", to: "asia-miles", ratio: 0.75, label: "1:0.75" },
  { from: "amex-mr", to: "delta", ratio: 0.75, label: "1:0.75" },
  { from: "amex-mr", to: "marriott", ratio: 1.2, label: "1:1.2" },
  { from: "amex-mr", to: "hilton", ratio: 1, label: "1:1" },
  { from: "amex-mr", to: "accor", ratio: 0.5, label: "2:1", notes: "1,000-point minimum." },
  { from: "amex-mr-select", to: "aeroplan", ratio: 1, label: "1:1" },
  { from: "amex-mr-select", to: "avios", ratio: 1, label: "1:1" },
  { from: "amex-mr-select", to: "marriott", ratio: 1.2, label: "1:1.2" },
  { from: "amex-mr-select", to: "hilton", ratio: 1, label: "1:1" },
  { from: "avion", to: "avios", ratio: 1, label: "1:1", notes: "Watch for 30%+ transfer bonuses a few times a year." },
  { from: "avion", to: "asia-miles", ratio: 1, label: "1:1" },
  { from: "avion", to: "aadvantage", ratio: 0.7, label: "10:7" },
  { from: "avion", to: "westjet", ratio: 1, label: "1:1", notes: "1 Avion point = 1¢ in WestJet value." },
  { from: "avion-premium", to: "westjet", ratio: 1, label: "1:1" },
  { from: "marriott", to: "aeroplan", ratio: 1 / 3, label: "3:1", notes: "+5,000 bonus miles per 60,000 points." },
  { from: "marriott", to: "avios", ratio: 1 / 3, label: "3:1", notes: "+5,000 bonus miles per 60,000 points." },
  { from: "marriott", to: "flying-blue", ratio: 1 / 3, label: "3:1", notes: "+5,000 bonus miles per 60,000 points." },
  { from: "marriott", to: "asia-miles", ratio: 1 / 3, label: "3:1", notes: "+5,000 bonus miles per 60,000 points." },
  { from: "marriott", to: "aadvantage", ratio: 1 / 3, label: "3:1", notes: "+5,000 bonus miles per 60,000 points." },
  { from: "marriott", to: "united", ratio: 1.1 / 3, label: "3:1.1", notes: "+10% bonus built in for United." },
  { from: "marriott", to: "delta", ratio: 1 / 3, label: "3:1", notes: "+5,000 bonus miles per 60,000 points." },
];

export type RuleScope = "lifetime" | "card" | "family" | "issuer" | "none";

/**
 * Which date starts the waiting period (`months`), taken from the most recent
 * matching card:
 * - approval: when it was approved
 * - closure: when it was closed (or switched away from, if product switches count)
 * - bonus_received: when its welcome bonus finished posting (approval if unknown)
 * - latest_of_any: the latest of approval, closure and bonus received
 */
export type ClockStart = "approval" | "closure" | "bonus_received" | "latest_of_any";

/** How sure we are of a rule: confirmed in the issuer's terms, reported by members, or not checked. */
export type RuleConfidence = "confirmed" | "reported" | "unverified";

export interface IssuerSeed {
  id: string;
  name: string;
  short: string;
  color: string;
  website: string;
  /** What counts as "the same card" for the waiting period. Cards can override this. */
  scope: RuleScope;
  /** Waiting period in months (null = none). Cards can override this. */
  months: number | null;
  rule: string;
  tips: string[];
  clock_starts: ClockStart;
  /** Whether a product switch into or out of a card counts as opening / closing it. */
  counts_product_switch: boolean;
  /** Whether the rule looks at everyone in the household, not just the applicant. Recorded only; not applied yet. */
  household_scope: boolean;
  /** Where the rule comes from (offer terms page, forum thread…). */
  source_url: string | null;
  /** YYYY-MM-DD the rule was last checked against the source. */
  last_verified: string | null;
  confidence: RuleConfidence;
}

/**
 * Application-velocity rules: a caution (and a planner block) once
 * `max_applications` or more cards from the issuer ("all" = any issuer) were
 * applied for or approved in the last `window_months`. Unlinked hard inquiries
 * from that lender count too. `message` may use {count}, {issuer} and {months}.
 */
export interface VelocityRule {
  id: string;
  issuer_id: string | "all";
  window_months: number;
  max_applications: number;
  message: string;
}

export const VELOCITY_RULES: VelocityRule[] = [
  {
    id: "bmo-2-in-12",
    issuer_id: "bmo",
    window_months: 12,
    max_applications: 2,
    message: "BMO may decline you: you've opened {count} BMO cards in the past {months} months.",
  },
];

export const ISSUERS: IssuerSeed[] = [
  {
    id: "amex",
    name: "American Express",
    short: "Amex",
    color: "#016fd0",
    website: "https://www.americanexpress.com/ca/",
    scope: "lifetime",
    months: null,
    rule: "Welcome bonuses are generally once per card, per lifetime. The offer terms exclude anyone who has or has had that card.",
    clock_starts: "latest_of_any",
    counts_product_switch: false,
    household_scope: false,
    source_url: null,
    last_verified: null,
    confidence: "unverified",
    tips: [
      "Each Amex card has its own bonus. Earning the Cobalt bonus does not block the Gold or Platinum bonus.",
      "Applying for the Business Gold and Business Platinum within 90 days of each other can be rejected as a duplicate.",
      "Most Amex cards have no published income requirement.",
      "Referral bonuses are generous, so a partner (P2) can refer you and earn points too.",
    ],
  },
  {
    id: "td",
    name: "TD",
    short: "TD",
    color: "#2a8a3e",
    website: "https://www.td.com/ca/en/personal-banking/products/credit-cards",
    scope: "card",
    months: 12,
    rule: "You usually can't get a bonus if you opened, activated or closed the same card in the last 12 months. For TD Aeroplan cards, the 12 months count from your last TD Aeroplan card of any tier.",
    clock_starts: "latest_of_any",
    counts_product_switch: false,
    household_scope: false,
    source_url: null,
    last_verified: null,
    confidence: "unverified",
    tips: [
      "First-year annual fee rebates are common on TD's Visa Infinite cards.",
      "A TD All-Inclusive chequing plan can waive the annual fee on one TD card.",
    ],
  },
  {
    id: "cibc",
    name: "CIBC",
    short: "CIBC",
    color: "#b5173a",
    website: "https://www.cibc.com/en/personal-banking/credit-cards.html",
    scope: "family",
    months: 12,
    rule: "Offers usually exclude anyone who opened, switched or closed a card in the same family (Aeroplan, Aventura or Dividend) in the last 12 months.",
    clock_starts: "latest_of_any",
    counts_product_switch: false,
    household_scope: false,
    source_url: null,
    last_verified: null,
    confidence: "unverified",
    tips: [
      "Aeroplan, Aventura and Dividend cards are separate families, each with its own bonuses.",
      "CIBC may decline you if you open several CIBC cards in a short time.",
    ],
  },
  {
    id: "rbc",
    name: "RBC",
    short: "RBC",
    color: "#005daa",
    website: "https://www.rbcroyalbank.com/credit-cards/",
    scope: "none",
    months: 12,
    rule: "RBC publishes no fixed waiting period. Members commonly re-apply about 12 months after closing, and switching between RBC cards can sometimes earn a bonus.",
    clock_starts: "latest_of_any",
    counts_product_switch: false,
    household_scope: false,
    source_url: null,
    last_verified: null,
    confidence: "unverified",
    tips: [
      "Avion points transfer to British Airways Avios, which is where they're worth the most.",
      "Watch for limited-time Avion transfer bonuses of 30% or more.",
    ],
  },
  {
    id: "bmo",
    name: "BMO",
    short: "BMO",
    color: "#0079c1",
    website: "https://www.bmo.com/main/personal/credit-cards/",
    scope: "card",
    months: 12,
    rule: "Typically, you need to wait about 12 months after holding the same BMO card. BMO may decline you if you've applied for more than two BMO cards in the last 12 months.",
    clock_starts: "latest_of_any",
    counts_product_switch: false,
    household_scope: false,
    source_url: null,
    last_verified: null,
    confidence: "unverified",
    tips: [
      "BMO bonuses are often tiered over 12 months, so plan your spending across the whole year.",
      "First-year fee waivers are common.",
    ],
  },
  {
    id: "scotia",
    name: "Scotiabank",
    short: "Scotia",
    color: "#ec111a",
    website: "https://www.scotiabank.com/ca/en/personal/credit-cards.html",
    scope: "card",
    months: 24,
    rule: "The fine print excludes current cardholders and anyone who held the card in the last 24 months. This is only partly enforced.",
    clock_starts: "latest_of_any",
    counts_product_switch: false,
    household_scope: false,
    source_url: null,
    last_verified: null,
    confidence: "unverified",
    tips: [
      "The Scotiabank Gold Amex and Passport cards have no foreign transaction fees.",
      "Scene+ points are worth 1¢ against travel charged to your card.",
    ],
  },
  {
    id: "nbc",
    name: "National Bank",
    short: "NBC",
    color: "#c8102e",
    website: "https://www.nbc.ca/personal/mastercard-credit-cards.html",
    scope: "issuer",
    months: 24,
    rule: "Not eligible for a welcome bonus if you've held any National Bank credit card in the last 24 months.",
    clock_starts: "latest_of_any",
    counts_product_switch: false,
    household_scope: false,
    source_url: null,
    last_verified: null,
    confidence: "unverified",
    tips: ["Some bonus points require extra products, such as payment insurance or a chequing package."],
  },
  {
    id: "mbna",
    name: "MBNA",
    short: "MBNA",
    color: "#1d4f91",
    website: "https://www.mbna.ca/en/credit-cards",
    scope: "card",
    months: 12,
    rule: "Typically not eligible if you've had the same MBNA card in the last 12 months.",
    clock_starts: "latest_of_any",
    counts_product_switch: false,
    household_scope: false,
    source_url: null,
    last_verified: null,
    confidence: "unverified",
    tips: ["MBNA adds a 10% points bonus on your birthday each year."],
  },
  {
    id: "tangerine",
    name: "Tangerine",
    short: "Tangerine",
    color: "#f26722",
    website: "https://www.tangerine.ca/en/personal/spend/credit-cards",
    scope: "card",
    months: 12,
    rule: "Typically not eligible if you've had the same Tangerine card in the last 12 months.",
    clock_starts: "latest_of_any",
    counts_product_switch: false,
    household_scope: false,
    source_url: null,
    last_verified: null,
    confidence: "unverified",
    tips: ["Tangerine cards let you pick your own bonus categories."],
  },
  {
    id: "pc",
    name: "PC Financial",
    short: "PC",
    color: "#1f1f1f",
    website: "https://www.pcfinancial.ca/en/credit-cards",
    scope: "none",
    months: 12,
    rule: "No published waiting period.",
    clock_starts: "latest_of_any",
    counts_product_switch: false,
    household_scope: false,
    source_url: null,
    last_verified: null,
    confidence: "unverified",
    tips: ["Best kept as a no-fee card for Loblaw and Shoppers spending."],
  },
  {
    id: "neo",
    name: "Neo Financial",
    short: "Neo",
    color: "#111111",
    website: "https://www.neofinancial.com/",
    scope: "none",
    months: 12,
    rule: "No published waiting period.",
    clock_starts: "latest_of_any",
    counts_product_switch: false,
    household_scope: false,
    source_url: null,
    last_verified: null,
    confidence: "unverified",
    tips: ["Neo issues the Cathay and United co-branded cards in Canada."],
  },
  {
    id: "brim",
    name: "Brim Financial",
    short: "Brim",
    color: "#0b1f3a",
    website: "https://brimfinancial.com/",
    scope: "none",
    months: 12,
    rule: "No published waiting period.",
    clock_starts: "latest_of_any",
    counts_product_switch: false,
    household_scope: false,
    source_url: null,
    last_verified: null,
    confidence: "unverified",
    tips: ["Brim cards have no foreign transaction fees."],
  },
  {
    id: "rogers",
    name: "Rogers Bank",
    short: "Rogers",
    color: "#da291c",
    website: "https://www.rogersbank.com/",
    scope: "none",
    months: null,
    rule: "No welcome bonus is usually offered.",
    clock_starts: "latest_of_any",
    counts_product_switch: false,
    household_scope: false,
    source_url: null,
    last_verified: null,
    confidence: "unverified",
    tips: ["Popular for U.S.-dollar spending thanks to its boosted USD cash back."],
  },
  {
    id: "home-trust",
    name: "Home Trust",
    short: "Home Trust",
    color: "#00573f",
    website: "https://www.hometrust.ca/credit-cards/",
    scope: "none",
    months: null,
    rule: "No welcome bonus is usually offered.",
    clock_starts: "latest_of_any",
    counts_product_switch: false,
    household_scope: false,
    source_url: null,
    last_verified: null,
    confidence: "unverified",
    tips: ["A no-fee card with no foreign transaction fees, useful for travel."],
  },
  {
    id: "wealthsimple",
    name: "Wealthsimple",
    short: "Wealthsimple",
    color: "#1a1a1a",
    website: "https://www.wealthsimple.com/en-ca/credit-card",
    scope: "none",
    months: null,
    rule: "Intro cash back is for new cardholders only.",
    clock_starts: "latest_of_any",
    counts_product_switch: false,
    household_scope: false,
    source_url: null,
    last_verified: null,
    confidence: "unverified",
    tips: ["The monthly fee is waived for clients with larger Wealthsimple balances."],
  },
];
