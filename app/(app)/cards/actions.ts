import { milestonesFromCatalog } from "@/lib/calc";
import { getCatalogCard, getIssuerMap, getPlayers, getUserCard } from "@/lib/data";
import { todayISO } from "@/lib/dates";
import { bool, date, id, int, month, num, parseMilestones, str } from "@/lib/form";
import { cardHref, navigate } from "@/lib/nav";
import { mutate, newId, nowStamp } from "@/lib/store";
import type { ActionState, CardStatus, Milestone, Network, UserCard } from "@/lib/types";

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

  const fields: Omit<UserCard, "id" | "user_id" | "created_at" | "updated_at"> = {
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
    spend_progress: Math.max(0, num(fd, "spend_progress") ?? 0),
    bonus_received_date: bonusReceived(milestones, date(fd, "bonus_received_date")),
    bonus_value_override: num(fd, "bonus_value_override"),
    referral_used: bool(fd, "referral_used"),
    application_source: str(fd, "application_source", 200),
    retention_offers: str(fd, "retention_offers"),
    product_change: str(fd, "product_change", 200),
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
    d.cards.push({ ...fields, id: savedId, user_id: 1, created_at: nowStamp(), updated_at: nowStamp() });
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

export async function updateSpend(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const cardId = id(fd, "card_id");
  const amount = num(fd, "spend_progress");
  const add = num(fd, "add_spend");
  if (!cardId) return { error: "Missing card." };
  const card = getUserCard(1, cardId);
  if (!card) return { error: "That card no longer exists." };
  const next = add !== null ? card.spend_progress + add : amount;
  if (next === null || next < 0) return { error: "Enter an amount of $0 or more." };
  updateCard(cardId, { spend_progress: Math.round(next * 100) / 100 });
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
  if (catalog && card.spend_progress === 0 && milestones.every((m) => m.status === "pending")) {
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
  updateCard(cardId, { status: "closed", closed_date: closed, product_change: str(fd, "product_change", 200) ?? card.product_change });
  return { ok: true };
}

export async function deleteCard(fd: FormData) {
  const cardId = id(fd, "card_id");
  if (!cardId) return;
  navigate("/cards");
  mutate((d) => {
    d.cards = d.cards.filter((c) => c.id !== cardId);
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
      spend_progress: 0,
      bonus_received_date: null,
      bonus_value_override: null,
      referral_used: false,
      application_source: null,
      retention_offers: null,
      product_change: null,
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
