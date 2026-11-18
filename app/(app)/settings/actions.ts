"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { destroySession, hashPassword, requireUser, verifyPassword } from "@/lib/auth";
import { getPlayers } from "@/lib/data";
import { db, tx } from "@/lib/db";
import { id, int, str } from "@/lib/form";
import type { ActionState } from "@/lib/types";

export async function updateProfile(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = requireUser();
  const name = str(fd, "name", 80);
  const email = str(fd, "email", 200)?.toLowerCase();
  if (!name) return { error: "Enter your name." };
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address." };
  const taken = db().prepare("SELECT 1 FROM users WHERE email = ? AND id != ?").get(email, user.id);
  if (taken) return { error: "Another account already uses that email." };
  db().prepare("UPDATE users SET name = ?, email = ? WHERE id = ?").run(name, email, user.id);
  revalidatePath("/", "layout");
  return { ok: true, message: "Profile updated." };
}

export async function changePassword(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = requireUser();
  const current = String(fd.get("current_password") ?? "");
  const next = String(fd.get("new_password") ?? "");
  const row = db().prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id) as { password_hash: string };
  if (!verifyPassword(current, row.password_hash)) return { error: "Your current password is incorrect." };
  if (next.length < 8) return { error: "Use at least 8 characters for your new password." };
  db().prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(next), user.id);
  return { ok: true, message: "Password changed." };
}

export async function savePlayer(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = requireUser();
  const name = str(fd, "name", 60);
  if (!name) return { error: "Enter a name." };
  const income = int(fd, "income");
  if (income !== null && income < 0) return { error: "Income can't be negative." };
  const playerId = id(fd, "player_id");
  if (playerId) {
    db().prepare("UPDATE players SET name = ?, income = ? WHERE id = ? AND user_id = ?").run(name, income, playerId, user.id);
  } else {
    if (getPlayers(user.id).length >= 6) return { error: "You can track up to 6 people." };
    db().prepare("INSERT INTO players (user_id, name, income) VALUES (?, ?, ?)").run(user.id, name, income);
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved." };
}

export async function removePlayer(fd: FormData) {
  const user = requireUser();
  const playerId = id(fd, "player_id");
  const players = getPlayers(user.id);
  const keep = players.find((p) => p.id !== playerId);
  if (!playerId || !keep || !players.some((p) => p.id === playerId)) return;
  tx(() => {
    // Hand the person's records to the first remaining household member, then remove them.
    for (const table of ["user_cards", "inquiries", "credit_scores", "point_balances", "redemptions", "referrals", "bank_bonuses"]) {
      db().prepare(`UPDATE ${table} SET player_id = ? WHERE user_id = ? AND player_id = ?`).run(keep.id, user.id, playerId);
    }
    db().prepare("DELETE FROM players WHERE id = ? AND user_id = ?").run(playerId, user.id);
  });
  revalidatePath("/", "layout");
}

export async function deleteAccount(fd: FormData) {
  const user = requireUser();
  if (str(fd, "confirm") !== "DELETE") return;
  destroySession();
  db().prepare("DELETE FROM users WHERE id = ?").run(user.id);
  redirect("/");
}
