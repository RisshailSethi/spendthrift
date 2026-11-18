"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getPlayers, getPrograms } from "@/lib/data";
import { db } from "@/lib/db";
import { todayISO } from "@/lib/dates";
import { date, id, num, str } from "@/lib/form";
import type { ActionState } from "@/lib/types";

export async function logRedemption(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = requireUser();
  const programId = str(fd, "program_id");
  const points = num(fd, "points");
  const cash = num(fd, "cash_price");
  const fees = num(fd, "fees") ?? 0;
  const description = str(fd, "description", 200) ?? "Redemption";
  if (!programId || !getPrograms().some((p) => p.id === programId)) return { error: "Choose a program." };
  if (!points || points <= 0) return { error: "Enter how many points you used." };
  if (cash === null || cash < 0) return { error: "Enter the cash price you'd otherwise pay." };
  if (fees < 0) return { error: "Taxes and fees can't be negative." };
  const players = getPlayers(user.id);
  const playerId = players.find((p) => p.id === id(fd, "player_id"))?.id ?? players[0]?.id ?? null;
  db()
    .prepare(
      "INSERT INTO redemptions (user_id, player_id, program_id, date, description, points, fees, cash_price, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    )
    .run(user.id, playerId, programId, date(fd, "date") ?? todayISO(), description, Math.round(points), fees, cash, str(fd, "notes", 1000));
  revalidatePath("/tools");
  return { ok: true, message: "Added to your redemption log." };
}

export async function deleteRedemption(fd: FormData) {
  const user = requireUser();
  const redemptionId = id(fd);
  if (!redemptionId) return;
  db().prepare("DELETE FROM redemptions WHERE id = ? AND user_id = ?").run(redemptionId, user.id);
  revalidatePath("/tools");
}
