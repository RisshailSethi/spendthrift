// View models that combine a user's card with catalog, program and rule data.
import { artFor } from "@/components/card-art";
import {
  bonusSummary,
  cardAgeYears,
  cardBonusValue,
  eligibilityFor,
  householdIncome,
  nextFee,
  type BonusSummary,
  type Eligibility,
  type FeeInfo,
} from "./calc";
import { getCatalogMap, getIssuerMap, getPlayers, getProgramMap, getUserCards, getValuations } from "./data";
import { todayISO } from "./dates";
import type { CatalogCard, Issuer, Player, Program, UserCard } from "./types";

export function loadViewContext(userId: number): ViewContext {
  return {
    catalog: getCatalogMap(),
    programs: getProgramMap(),
    issuers: getIssuerMap(),
    players: getPlayers(userId),
    vals: getValuations(userId),
    allCards: getUserCards(userId),
    today: todayISO(),
  };
}

export interface CardView {
  card: UserCard;
  catalog: CatalogCard | undefined;
  program: Program | undefined;
  issuer: Issuer | undefined;
  player: Player | undefined;
  art: [string, string];
  bonus: BonusSummary;
  fee: FeeInfo | null;
  ageYears: number | null;
  value: { earned: number; pending: number };
  /** For closed cards: when the welcome bonus is earnable again. */
  againEligibility: Eligibility | null;
}

export interface ViewContext {
  catalog: Map<string, CatalogCard>;
  programs: Map<string, Program>;
  issuers: Map<string, Issuer>;
  players: Player[];
  vals: Map<string, number>;
  allCards: UserCard[];
  today: string;
}

export function buildCardView(card: UserCard, ctx: ViewContext): CardView {
  const catalog = card.catalog_slug ? ctx.catalog.get(card.catalog_slug) : undefined;
  const player = ctx.players.find((p) => p.id === card.player_id);
  const issuer = card.issuer_id ? ctx.issuers.get(card.issuer_id) : undefined;
  let againEligibility: Eligibility | null = null;
  if (card.status === "closed" && catalog) {
    const playerCards = ctx.allCards.filter((c) => c.player_id === card.player_id);
    againEligibility = eligibilityFor(
      catalog,
      issuer,
      playerCards,
      ctx.catalog,
      player ?? null,
      householdIncome(ctx.players),
      ctx.today
    );
  }
  return {
    card,
    catalog,
    program: card.program_id ? ctx.programs.get(card.program_id) : undefined,
    issuer,
    player,
    art: artFor(catalog, card.issuer_id),
    bonus: bonusSummary(card, ctx.today),
    fee: nextFee(card, ctx.today),
    ageYears: cardAgeYears(card, ctx.today),
    value: cardBonusValue(card, ctx.vals, ctx.today),
    againEligibility,
  };
}

export const STATUS_META: Record<UserCard["status"], { label: string; tone: "green" | "blue" | "gray" | "red" | "violet" }> = {
  active: { label: "Open", tone: "green" },
  pending: { label: "Applied", tone: "blue" },
  planned: { label: "Planned", tone: "violet" },
  closed: { label: "Closed", tone: "gray" },
  denied: { label: "Denied", tone: "red" },
};
