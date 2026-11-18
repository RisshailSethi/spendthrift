"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getPlayers, getPrograms, getUserCard } from "@/lib/data";
import { db } from "@/lib/db";
import { todayISO } from "@/lib/dates";
import { date, id, int, str } from "@/lib/form";
import type { ActionState } from "@/lib/types";

export async function logReferral(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = requireUser();
  const cardId = id(fd, "user_card_id");
  const card = cardId ? getUserCard(user.id, cardId) : null;
  const cardName = card?.name ?? str(fd, "card_name", 120);
  if (!cardName) return { error: "Choose the card you referred someone to." };
  const points = int(fd, "points");
  if (points === null || points < 0) return { error: "Enter the points you earned (0 if pending)." };
  const programId = str(fd, "program_id") ?? card?.program_id ?? null;
  if (programId && !getPrograms().some((p) => p.id === programId)) return { error: "Unknown program." };
  const players = getPlayers(user.id);
  const playerId = players.find((p) => p.id === id(fd, "player_id"))?.id ?? card?.player_id ?? players[0]?.id ?? null;
  db()
    .prepare(
      "INSERT INTO referrals (user_id, player_id, user_card_id, card_name, referred_name, date, points, program_id, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    )
    .run(user.id, playerId, card?.id ?? null, cardName, str(fd, "referred_name", 120), date(fd, "date") ?? todayISO(), points, programId, str(fd, "notes", 1000));
  revalidatePath("/referrals");
  return { ok: true };
}

export async function deleteReferral(fd: FormData) {
  const user = requireUser();
  const referralId = id(fd);
  if (referralId) db().prepare("DELETE FROM referrals WHERE id = ? AND user_id = ?").run(referralId, user.id);
  revalidatePath("/referrals");
}
