"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { milestonesFromCatalog } from "@/lib/calc";
import { getCatalogCard, getIssuerMap, getPlayers, getUserCard } from "@/lib/data";
import { db, tx } from "@/lib/db";
import { todayISO } from "@/lib/dates";
import { bool, date, id, int, month, num, parseMilestones, str } from "@/lib/form";
import type { ActionState, CardStatus, Milestone } from "@/lib/types";

const STATUSES: CardStatus[] = ["planned", "pending", "active", "closed", "denied"];

function revalidateCards(cardId?: number) {
  revalidatePath("/cards");
  revalidatePath("/dashboard");
  revalidatePath("/explore");
  revalidatePath("/credit");
  if (cardId) revalidatePath(`/cards/${cardId}`);
}

function ownedPlayer(userId: number, playerId: number | null): number | null {
  const players = getPlayers(userId);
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

export async function saveCard(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = requireUser();
  const cardId = id(fd, "card_id");
  const existing = cardId ? getUserCard(user.id, cardId) : null;
  if (cardId && !existing) return { error: "That card no longer exists." };

  const status = (str(fd, "status") as CardStatus) ?? "active";
  if (!STATUSES.includes(status)) return { error: "Choose a status." };

  const catalogSlug = str(fd, "catalog_slug");
  const catalog = catalogSlug ? getCatalogCard(catalogSlug) : null;
  const issuers = getIssuerMap();
  const issuerId = str(fd, "issuer_id") ?? catalog?.issuer_id ?? null;
  const issuer = issuerId ? issuers.get(issuerId) : undefined;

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

  const row = {
    player_id: ownedPlayer(user.id, id(fd, "player_id")),
    catalog_slug: catalog?.slug ?? null,
    name,
    issuer_id: issuer?.id ?? null,
    issuer_name: issuerName,
    network: ["visa", "mastercard", "amex"].includes(str(fd, "network") ?? "") ? str(fd, "network") : null,
    kind: str(fd, "kind") === "business" ? "business" : "personal",
    program_id: str(fd, "program_id"),
    status,
    applied_date: applied,
    approved_date: status === "planned" || status === "denied" ? null : approved,
    closed_date: status === "closed" ? closed : null,
    planned_for: status === "planned" ? month(fd, "planned_for") : null,
    credit_limit: num(fd, "credit_limit"),
    annual_fee: num(fd, "annual_fee") ?? 0,
    first_year_waived: bool(fd, "first_year_waived") ? 1 : 0,
    statement_day: statementDay,
    fx_fee: num(fd, "fx_fee"),
    milestones: JSON.stringify(milestones),
    spend_progress: Math.max(0, num(fd, "spend_progress") ?? 0),
    bonus_received_date: bonusReceived(milestones, date(fd, "bonus_received_date")),
    bonus_value_override: num(fd, "bonus_value_override"),
    referral_used: bool(fd, "referral_used") ? 1 : 0,
    application_source: str(fd, "application_source", 200),
    retention_offers: str(fd, "retention_offers"),
    product_change: str(fd, "product_change", 200),
    denial_reason: status === "denied" ? str(fd, "denial_reason", 500) : null,
    nexus_credit_used: date(fd, "nexus_credit_used"),
    last_used_date: date(fd, "last_used_date"),
    notes: str(fd, "notes", 5000),
  };

  const cols = Object.keys(row) as (keyof typeof row)[];
  let savedId = cardId;
  tx(() => {
    if (existing && cardId) {
      db()
        .prepare(`UPDATE user_cards SET ${cols.map((c) => `${c} = @${c}`).join(", ")}, updated_at = datetime('now') WHERE id = @id AND user_id = @user_id`)
        .run({ ...row, id: cardId, user_id: user.id });
    } else {
      const result = db()
        .prepare(`INSERT INTO user_cards (user_id, ${cols.join(", ")}) VALUES (@user_id, ${cols.map((c) => `@${c}`).join(", ")})`)
        .run({ ...row, user_id: user.id });
      savedId = Number(result.lastInsertRowid);

      const inquiry = str(fd, "log_inquiry");
      if (inquiry && inquiry !== "none" && status !== "planned") {
        db()
          .prepare(
            "INSERT INTO inquiries (user_id, player_id, user_card_id, lender, reason, date, equifax, transunion) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
          )
          .run(
            user.id,
            row.player_id,
            savedId,
            issuerName,
            `Credit card application: ${name}`,
            applied ?? approved ?? todayISO(),
            inquiry === "equifax" || inquiry === "both" ? 1 : 0,
            inquiry === "transunion" || inquiry === "both" ? 1 : 0
          );
      }
    }
  });

  revalidateCards(savedId ?? undefined);
  redirect(existing ? `/cards/${savedId}?saved=1` : `/cards/${savedId}?created=1`);
}

export async function updateSpend(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = requireUser();
  const cardId = id(fd, "card_id");
  const amount = num(fd, "spend_progress");
  const add = num(fd, "add_spend");
  if (!cardId) return { error: "Missing card." };
  const card = getUserCard(user.id, cardId);
  if (!card) return { error: "That card no longer exists." };
  const next = add !== null ? card.spend_progress + add : amount;
  if (next === null || next < 0) return { error: "Enter an amount of $0 or more." };
  db()
    .prepare("UPDATE user_cards SET spend_progress = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?")
    .run(Math.round(next * 100) / 100, cardId, user.id);
  revalidateCards(cardId);
  return { ok: true };
}

export async function setMilestoneStatus(fd: FormData) {
  const user = requireUser();
  const cardId = id(fd, "card_id");
  const index = int(fd, "index");
  const status = str(fd, "status");
  if (!cardId || index === null || !["pending", "posted", "missed"].includes(status ?? "")) return;
  const card = getUserCard(user.id, cardId);
  if (!card || !card.milestones[index]) return;
  const milestones = card.milestones.map((m, i) =>
    i === index
      ? { ...m, status: status as Milestone["status"], posted_date: status === "posted" ? todayISO() : null }
      : m
  );
  const received = status === "pending" ? null : bonusReceived(milestones, card.bonus_received_date);
  db()
    .prepare("UPDATE user_cards SET milestones = ?, bonus_received_date = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?")
    .run(JSON.stringify(milestones), received, cardId, user.id);
  revalidateCards(cardId);
}

export async function approveCard(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = requireUser();
  const cardId = id(fd, "card_id");
  const approved = date(fd, "approved_date");
  if (!cardId || !approved) return { error: "Choose the approval date." };
  const card = getUserCard(user.id, cardId);
  if (!card) return { error: "That card no longer exists." };
  let milestones = card.milestones;
  const catalog = card.catalog_slug ? getCatalogCard(card.catalog_slug) : null;
  if (catalog && card.spend_progress === 0 && milestones.every((m) => m.status === "pending")) {
    milestones = milestonesFromCatalog(catalog, approved);
  }
  db()
    .prepare(
      "UPDATE user_cards SET status = 'active', approved_date = ?, applied_date = COALESCE(applied_date, ?), credit_limit = COALESCE(?, credit_limit), milestones = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?"
    )
    .run(approved, approved, num(fd, "credit_limit"), JSON.stringify(milestones), cardId, user.id);
  revalidateCards(cardId);
  return { ok: true };
}

export async function closeCard(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = requireUser();
  const cardId = id(fd, "card_id");
  const closed = date(fd, "closed_date");
  if (!cardId || !closed) return { error: "Choose the date you closed the card." };
  const card = getUserCard(user.id, cardId);
  if (!card) return { error: "That card no longer exists." };
  if (card.approved_date && closed < card.approved_date) return { error: "The closing date can't be before the approval date." };
  db()
    .prepare(
      "UPDATE user_cards SET status = 'closed', closed_date = ?, product_change = COALESCE(?, product_change), updated_at = datetime('now') WHERE id = ? AND user_id = ?"
    )
    .run(closed, str(fd, "product_change", 200), cardId, user.id);
  revalidateCards(cardId);
  return { ok: true };
}

export async function deleteCard(fd: FormData) {
  const user = requireUser();
  const cardId = id(fd, "card_id");
  if (!cardId) return;
  db().prepare("DELETE FROM user_cards WHERE id = ? AND user_id = ?").run(cardId, user.id);
  revalidateCards();
  redirect("/cards");
}

/** Adds a catalog card to the user's plan (status "planned"). */
export async function planCard(fd: FormData) {
  const user = requireUser();
  const slug = str(fd, "slug");
  const catalog = slug ? getCatalogCard(slug) : null;
  if (!catalog) return;
  const issuer = getIssuerMap().get(catalog.issuer_id);
  const playerId = ownedPlayer(user.id, id(fd, "player_id"));
  const result = db()
    .prepare(
      `INSERT INTO user_cards (user_id, player_id, catalog_slug, name, issuer_id, issuer_name, network, kind, program_id, status,
        planned_for, annual_fee, first_year_waived, fx_fee, milestones)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'planned', ?, ?, ?, ?, ?)`
    )
    .run(
      user.id,
      playerId,
      catalog.slug,
      catalog.name,
      catalog.issuer_id,
      issuer?.name ?? catalog.issuer_id,
      catalog.network,
      catalog.kind,
      catalog.program_id,
      month(fd, "planned_for") ?? todayISO().slice(0, 7),
      catalog.annual_fee,
      catalog.first_year_waived ? 1 : 0,
      catalog.fx_fee,
      JSON.stringify(milestonesFromCatalog(catalog, null))
    );
  revalidateCards();
  redirect(`/cards/${Number(result.lastInsertRowid)}?planned=1`);
}
