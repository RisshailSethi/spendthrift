import { milestonesFromCatalog } from "@/lib/calc";
import { getCatalogCard, getIssuerMap, getPlayers, getUserCard } from "@/lib/data";
import { todayISO } from "@/lib/dates";
import { bool, date, id, int, month, num, parseMilestones, str } from "@/lib/form";
import { cardHref, navigate } from "@/lib/nav";
import { getState, mutate, newId, nowStamp } from "@/lib/store";
import type { ActionState, CardStatus, Milestone, Network, SpendEntry, UserCard } from "@/lib/types";

const STATUSES: CardStatus[] = ["planned", "pending", "active", "closed", "denied"];

function ownedPlayer(playerId: number | null): number | null {
  const players = getPlayers();
  if (playerId && players.some((p) => p.id === playerId)) return playerId;
  return players[0]?.id ?? null;
}

/** All milestones posted → record when the bonus finished posting. */
function bonusReceived(milestones: Milestone[], current: string | null): string | null {
  if (current) return current;
  if (milestones.length && milestones.every((m) => m.status !== "pending") && milestones.some((m) => m.status === "posted")) {
    const dates = milestones.map((m) => m.posted_date).filter((d): d is string => !!d);
    return dates.length ? dates.sort().at(-1)! : todayISO();
  }
  return null;
}

function updateCard(cardId: number, patch: Partial<UserCard>) {
  mutate((d) => {
    const card = d.cards.find((c) => c.id === cardId);
    if (card) Object.assign(card, patch, { updated_at: nowStamp() });
  });
}

export async function saveCard(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const cardId = id(fd, "card_id");
  const existing = cardId ? getUserCard(1, cardId) : null;
  if (cardId && !existing) return { error: "That card no longer exists." };

  const status = (str(fd, "status") as CardStatus) ?? "active";
  if (!STATUSES.includes(status)) return { error: "Choose a status." };

  const catalogSlug = str(fd, "catalog_slug");
  const catalog = catalogSlug ? getCatalogCard(catalogSlug) : null;
  const issuerId = str(fd, "issuer_id") ?? catalog?.issuer_id ?? null;
  const issuer = issuerId ? getIssuerMap().get(issuerId) : undefined;

  const name = str(fd, "name", 120) ?? catalog?.name;
  if (!name) return { error: "Give the card a name." };
  const issuerName = issuer?.name ?? str(fd, "issuer_name", 80) ?? "Other";

  const applied = date(fd, "applied_date");
  const approved = date(fd, "approved_date");
  const closed = date(fd, "closed_date");
  if (status === "active" && !approved) return { error: "Add the date the card was approved." };
  if (status === "closed" && !closed) return { error: "Add the date the card was closed." };
  if (approved && applied && approved < applied) return { error: "The approval date can't be before the application date." };

  const milestones = parseMilestones(str(fd, "milestones", 20000));
  const statementDay = int(fd, "statement_day");
  if (statementDay !== null && (statementDay < 1 || statementDay > 31)) return { error: "Statement day must be between 1 and 31." };
  const network = str(fd, "network");

  const fields: Omit<UserCard, "id" | "user_id" | "created_at" | "updated_at" | "retention_offers" | "product_changes"> = {
    player_id: ownedPlayer(id(fd, "player_id")),
    catalog_slug: catalog?.slug ?? null,
    name,
    issuer_id: issuer?.id ?? null,
    issuer_name: issuerName,
    network: ["visa", "mastercard", "amex"].includes(network ?? "") ? (network as Network) : null,
    kind: str(fd, "kind") === "business" ? "business" : "personal",
    program_id: str(fd, "program_id"),
    status,
    applied_date: applied,
    approved_date: status === "planned" || status === "denied" ? null : approved,
    closed_date: status === "closed" ? closed : null,
    planned_for: status === "planned" ? month(fd, "planned_for") : null,
    credit_limit: num(fd, "credit_limit"),
    annual_fee: num(fd, "annual_fee") ?? 0,
    first_year_waived: bool(fd, "first_year_waived"),
    statement_day: statementDay,
    fx_fee: num(fd, "fx_fee"),
    milestones,
    bonus_received_date: bonusReceived(milestones, date(fd, "bonus_received_date")),
    bonus_value_override: num(fd, "bonus_value_override"),
    referral_used: bool(fd, "referral_used"),
    application_source: str(fd, "application_source", 200),
    denial_reason: status === "denied" ? str(fd, "denial_reason", 500) : null,
    nexus_credit_used: date(fd, "nexus_credit_used"),
    last_used_date: date(fd, "last_used_date"),
    notes: str(fd, "notes", 5000),
  };

  let savedId = cardId ?? 0;
  mutate((d) => {
    if (existing && cardId) {
      const card = d.cards.find((c) => c.id === cardId);
      if (card) Object.assign(card, fields, { updated_at: nowStamp() });
      return;
    }
    savedId = newId(d);
    d.cards.push({
      ...fields,
      retention_offers: [],
      product_changes: [],
      id: savedId,
      user_id: 1,
      created_at: nowStamp(),
      updated_at: nowStamp(),
    });
    const opening = num(fd, "opening_spend");
    if (opening && opening > 0) {
      d.spend.push({
        id: newId(d),
        user_card_id: savedId,
        date: fields.approved_date ?? applied ?? todayISO(),
        amount: Math.round(opening * 100) / 100,
        note: "Opening balance",
        source: "manual",
      });
    }
    const inquiry = str(fd, "log_inquiry");
    if (inquiry && inquiry !== "none" && status !== "planned") {
      d.inquiries.push({
        id: newId(d),
        user_id: 1,
        player_id: fields.player_id,
        user_card_id: savedId,
        lender: issuerName,
        reason: `Credit card application: ${name}`,
        date: applied ?? approved ?? todayISO(),
        equifax: inquiry === "equifax" || inquiry === "both",
        transunion: inquiry === "transunion" || inquiry === "both",
      });
    }
  });

  navigate(cardHref(savedId, existing ? "saved" : "created"));
  return { ok: true };
}

const round = (n: number) => Math.round(n * 100) / 100;

function cardSpent(cardId: number): number {
  return round(getState().spend.filter((e) => e.user_card_id === cardId).reduce((s, e) => s + e.amount, 0));
}

/** "Add spend" logs a purchase; "Set total" logs an adjustment for the difference. */
export async function updateSpend(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const cardId = id(fd, "card_id");
  const total = num(fd, "spend_total");
  const add = num(fd, "add_spend");
  if (!cardId) return { error: "Missing card." };
  const card = getUserCard(1, cardId);
  if (!card) return { error: "That card no longer exists." };
  const current = cardSpent(cardId);
  if (add === null && (total === null || total < 0)) return { error: "Enter an amount of $0 or more." };
  const amount = add !== null ? round(add) : round(total! - current);
  if (amount === 0) return { ok: true };
  if (current + amount < 0) return { error: "That would take your total spend below $0." };
  addSpendEntries(cardId, [
    {
      date: date(fd, "date") ?? todayISO(),
      amount,
      note: str(fd, "note", 200) ?? (add !== null ? null : `Adjusted total to ${total}`),
      source: "manual",
    },
  ]);
  return { ok: true };
}

export function addSpendEntries(cardId: number, entries: Omit<SpendEntry, "id" | "user_card_id">[]) {
  mutate((d) => {
    for (const e of entries) d.spend.push({ ...e, amount: round(e.amount), id: newId(d), user_card_id: cardId });
    const card = d.cards.find((c) => c.id === cardId);
    if (card) card.updated_at = nowStamp();
  });
}

export async function deleteSpendEntry(fd: FormData) {
  const entryId = id(fd, "entry_id");
  if (!entryId) return;
  mutate((d) => {
    d.spend = d.spend.filter((e) => e.id !== entryId);
  });
}

export async function addRetentionOffer(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const cardId = id(fd, "card_id");
  const when = date(fd, "date");
  const offer = str(fd, "offer", 300);
  if (!cardId || !when || !offer) return { error: "Add the date and what was offered." };
  const card = getUserCard(1, cardId);
  if (!card) return { error: "That card no longer exists." };
  const retention_offers = [...card.retention_offers, { date: when, offer, accepted: bool(fd, "accepted") }].sort((a, b) =>
    a.date.localeCompare(b.date)
  );
  updateCard(cardId, { retention_offers });
  return { ok: true };
}

export async function removeRetentionOffer(fd: FormData) {
  const cardId = id(fd, "card_id");
  const index = int(fd, "index");
  const card = cardId ? getUserCard(1, cardId) : null;
  if (!card || index === null) return;
  updateCard(card.id, { retention_offers: card.retention_offers.filter((_, i) => i !== index) });
}

/**
 * Product switch: the account (and its approval date) carries on as the new
 * product. The card's catalog details move to the new card and the switch is
 * kept in `product_changes` for the eligibility rules.
 */
export async function switchProduct(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const cardId = id(fd, "card_id");
  const when = date(fd, "date");
  const slug = str(fd, "to_slug");
  const target = slug ? getCatalogCard(slug) : null;
  if (!cardId || !when || !target) return { error: "Choose the new card and the date of the switch." };
  const card = getUserCard(1, cardId);
  if (!card) return { error: "That card no longer exists." };
  if (target.slug === card.catalog_slug) return { error: "That's the card you already have." };
  if (card.approved_date && when < card.approved_date) return { error: "The switch can't be before the approval date." };
  const issuer = getIssuerMap().get(target.issuer_id);
  updateCard(cardId, {
    product_changes: [...card.product_changes, { date: when, from_slug: card.catalog_slug, to_slug: target.slug }],
    catalog_slug: target.slug,
    name: target.name,
    issuer_id: target.issuer_id,
    issuer_name: issuer?.name ?? card.issuer_name,
    network: target.network,
    kind: target.kind,
    program_id: target.program_id,
    annual_fee: target.annual_fee,
    first_year_waived: false,
    fx_fee: target.fx_fee,
  });
  return { ok: true };
}

export async function setMilestoneStatus(fd: FormData) {
  const cardId = id(fd, "card_id");
  const index = int(fd, "index");
  const status = str(fd, "status");
  if (!cardId || index === null || !["pending", "posted", "missed"].includes(status ?? "")) return;
  const card = getUserCard(1, cardId);
  if (!card || !card.milestones[index]) return;
  const milestones = card.milestones.map((m, i) =>
    i === index ? { ...m, status: status as Milestone["status"], posted_date: status === "posted" ? todayISO() : null } : m
  );
  const received = status === "pending" ? null : bonusReceived(milestones, card.bonus_received_date);
  updateCard(cardId, { milestones, bonus_received_date: received });
}

export async function approveCard(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const cardId = id(fd, "card_id");
  const approved = date(fd, "approved_date");
  if (!cardId || !approved) return { error: "Choose the approval date." };
  const card = getUserCard(1, cardId);
  if (!card) return { error: "That card no longer exists." };
  let milestones = card.milestones;
  const catalog = card.catalog_slug ? getCatalogCard(card.catalog_slug) : null;
  if (catalog && cardSpent(cardId) === 0 && milestones.every((m) => m.status === "pending")) {
    milestones = milestonesFromCatalog(catalog, approved);
  }
  updateCard(cardId, {
    status: "active",
    approved_date: approved,
    applied_date: card.applied_date ?? approved,
    credit_limit: num(fd, "credit_limit") ?? card.credit_limit,
    milestones,
  });
  return { ok: true };
}

export async function closeCard(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const cardId = id(fd, "card_id");
  const closed = date(fd, "closed_date");
  if (!cardId || !closed) return { error: "Choose the date you closed the card." };
  const card = getUserCard(1, cardId);
  if (!card) return { error: "That card no longer exists." };
  if (card.approved_date && closed < card.approved_date) return { error: "The closing date can't be before the approval date." };
  updateCard(cardId, { status: "closed", closed_date: closed });
  return { ok: true };
}

export async function deleteCard(fd: FormData) {
  const cardId = id(fd, "card_id");
  if (!cardId) return;
  navigate("/cards");
  mutate((d) => {
    d.cards = d.cards.filter((c) => c.id !== cardId);
    d.spend = d.spend.filter((e) => e.user_card_id !== cardId);
    for (const list of [d.inquiries, d.referrals]) list.forEach((x) => x.user_card_id === cardId && (x.user_card_id = null));
  });
}

/** Adds a catalog card to the user's plan (status "planned"). */
export async function planCard(fd: FormData) {
  const slug = str(fd, "slug");
  const catalog = slug ? getCatalogCard(slug) : null;
  if (!catalog) return;
  const issuer = getIssuerMap().get(catalog.issuer_id);
  let cardId = 0;
  mutate((d) => {
    cardId = newId(d);
    d.cards.push({
      id: cardId,
      user_id: 1,
      player_id: ownedPlayer(id(fd, "player_id")),
      catalog_slug: catalog.slug,
      name: catalog.name,
      issuer_id: catalog.issuer_id,
      issuer_name: issuer?.name ?? catalog.issuer_id,
      network: catalog.network,
      kind: catalog.kind,
      program_id: catalog.program_id,
      status: "planned",
      applied_date: null,
      approved_date: null,
      closed_date: null,
      planned_for: month(fd, "planned_for") ?? todayISO().slice(0, 7),
      credit_limit: null,
      annual_fee: catalog.annual_fee,
      first_year_waived: catalog.first_year_waived,
      statement_day: null,
      fx_fee: catalog.fx_fee,
      milestones: milestonesFromCatalog(catalog, null),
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
    });
  });
  navigate(cardHref(cardId, "planned"));
}
