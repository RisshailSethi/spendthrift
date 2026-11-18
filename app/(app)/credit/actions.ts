"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getPlayers } from "@/lib/data";
import { db } from "@/lib/db";
import { todayISO } from "@/lib/dates";
import { bool, date, id, int, str } from "@/lib/form";
import type { ActionState } from "@/lib/types";

function playerFor(userId: number, fd: FormData) {
  const players = getPlayers(userId);
  return players.find((p) => p.id === id(fd, "player_id"))?.id ?? players[0]?.id ?? null;
}

function refresh() {
  revalidatePath("/credit");
  revalidatePath("/dashboard");
}

export async function logScore(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = requireUser();
  const equifax = int(fd, "equifax");
  const transunion = int(fd, "transunion");
  if (equifax === null && transunion === null) return { error: "Enter at least one score." };
  for (const s of [equifax, transunion]) {
    if (s !== null && (s < 300 || s > 900)) return { error: "Canadian credit scores range from 300 to 900." };
  }
  db()
    .prepare("INSERT INTO credit_scores (user_id, player_id, date, equifax, transunion, source) VALUES (?, ?, ?, ?, ?, ?)")
    .run(user.id, playerFor(user.id, fd), date(fd, "date") ?? todayISO(), equifax, transunion, str(fd, "source", 80));
  refresh();
  return { ok: true };
}

export async function deleteScore(fd: FormData) {
  const user = requireUser();
  const scoreId = id(fd);
  if (scoreId) db().prepare("DELETE FROM credit_scores WHERE id = ? AND user_id = ?").run(scoreId, user.id);
  refresh();
}

export async function logInquiry(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = requireUser();
  const lender = str(fd, "lender", 120);
  if (!lender) return { error: "Who pulled your credit?" };
  const equifax = bool(fd, "equifax");
  const transunion = bool(fd, "transunion");
  db()
    .prepare("INSERT INTO inquiries (user_id, player_id, lender, reason, date, equifax, transunion) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(user.id, playerFor(user.id, fd), lender, str(fd, "reason", 200), date(fd, "date") ?? todayISO(), equifax ? 1 : 0, transunion ? 1 : 0);
  refresh();
  return { ok: true };
}

export async function deleteInquiry(fd: FormData) {
  const user = requireUser();
  const inquiryId = id(fd);
  if (inquiryId) db().prepare("DELETE FROM inquiries WHERE id = ? AND user_id = ?").run(inquiryId, user.id);
  refresh();
}
