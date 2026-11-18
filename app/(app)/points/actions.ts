"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getPlayers, getPrograms } from "@/lib/data";
import { db, tx } from "@/lib/db";
import { todayISO } from "@/lib/dates";
import { date, id, num, str } from "@/lib/form";
import type { ActionState } from "@/lib/types";

function refresh() {
  revalidatePath("/points");
  revalidatePath("/dashboard");
  revalidatePath("/explore");
  revalidatePath("/tools");
}

export async function saveBalance(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = requireUser();
  const programId = str(fd, "program_id");
  const balance = num(fd, "balance");
  if (!programId || !getPrograms().some((p) => p.id === programId)) return { error: "Choose a rewards program." };
  if (balance === null || balance < 0) return { error: "Enter a balance of 0 or more." };
  const players = getPlayers(user.id);
  const playerId = players.find((p) => p.id === id(fd, "player_id"))?.id ?? players[0]?.id ?? null;
  db()
    .prepare("INSERT INTO point_balances (user_id, player_id, program_id, balance, as_of) VALUES (?, ?, ?, ?, ?)")
    .run(user.id, playerId, programId, Math.round(balance), date(fd, "as_of") ?? todayISO());
  refresh();
  return { ok: true };
}

export async function removeProgram(fd: FormData) {
  const user = requireUser();
  const programId = str(fd, "program_id");
  const playerId = id(fd, "player_id");
  if (!programId) return;
  db()
    .prepare("DELETE FROM point_balances WHERE user_id = ? AND program_id = ? AND (player_id IS ? OR player_id = ?)")
    .run(user.id, programId, playerId, playerId);
  refresh();
}

export async function saveValuations(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = requireUser();
  const programs = getPrograms();
  tx(() => {
    const upsert = db().prepare(
      "INSERT INTO user_valuations (user_id, program_id, cpp) VALUES (?, ?, ?) ON CONFLICT(user_id, program_id) DO UPDATE SET cpp = excluded.cpp"
    );
    const remove = db().prepare("DELETE FROM user_valuations WHERE user_id = ? AND program_id = ?");
    for (const p of programs) {
      const value = num(fd, `cpp_${p.id}`);
      if (value === null || value <= 0 || Math.abs(value - p.cpp) < 1e-9) remove.run(user.id, p.id);
      else upsert.run(user.id, p.id, Math.min(value, 100));
    }
  });
  refresh();
  return { ok: true, message: "Valuations saved." };
}

export async function resetValuations() {
  const user = requireUser();
  db().prepare("DELETE FROM user_valuations WHERE user_id = ?").run(user.id);
  refresh();
}
