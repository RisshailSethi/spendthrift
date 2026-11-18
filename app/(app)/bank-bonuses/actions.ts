"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getPlayers } from "@/lib/data";
import { db } from "@/lib/db";
import { todayISO } from "@/lib/dates";
import { date, id, num, str } from "@/lib/form";
import type { ActionState } from "@/lib/types";

function refresh() {
  revalidatePath("/bank-bonuses");
  revalidatePath("/dashboard");
}

export async function saveBankBonus(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = requireUser();
  const bank = str(fd, "bank", 80);
  if (!bank) return { error: "Enter the bank." };
  const amount = num(fd, "bonus_amount");
  if (amount === null || amount < 0) return { error: "Enter the bonus amount." };
  const link = str(fd, "link", 500);
  if (link && !/^https?:\/\//i.test(link)) return { error: "Links need to start with http:// or https://" };
  const players = getPlayers(user.id);
  const row = {
    player_id: players.find((p) => p.id === id(fd, "player_id"))?.id ?? players[0]?.id ?? null,
    bank,
    account_name: str(fd, "account_name", 120),
    opened_date: date(fd, "opened_date"),
    bonus_amount: amount,
    requirements: str(fd, "requirements", 1000),
    deposit_required: num(fd, "deposit_required"),
    requirement_deadline: date(fd, "requirement_deadline"),
    bonus_received_date: date(fd, "bonus_received_date"),
    keep_open_until: date(fd, "keep_open_until"),
    closed_date: date(fd, "closed_date"),
    monthly_fee: num(fd, "monthly_fee"),
    link,
    notes: str(fd, "notes", 2000),
  };
  const cols = Object.keys(row) as (keyof typeof row)[];
  const existing = id(fd, "bonus_id");
  if (existing) {
    db()
      .prepare(`UPDATE bank_bonuses SET ${cols.map((c) => `${c} = @${c}`).join(", ")} WHERE id = @id AND user_id = @user_id`)
      .run({ ...row, id: existing, user_id: user.id });
  } else {
    db()
      .prepare(`INSERT INTO bank_bonuses (user_id, ${cols.join(", ")}) VALUES (@user_id, ${cols.map((c) => `@${c}`).join(", ")})`)
      .run({ ...row, user_id: user.id });
  }
  refresh();
  return { ok: true };
}

export async function markBankBonus(fd: FormData) {
  const user = requireUser();
  const bonusId = id(fd);
  const field = str(fd, "field");
  if (!bonusId || (field !== "bonus_received_date" && field !== "closed_date")) return;
  db().prepare(`UPDATE bank_bonuses SET ${field} = ? WHERE id = ? AND user_id = ?`).run(todayISO(), bonusId, user.id);
  refresh();
}

export async function deleteBankBonus(fd: FormData) {
  const user = requireUser();
  const bonusId = id(fd);
  if (bonusId) db().prepare("DELETE FROM bank_bonuses WHERE id = ? AND user_id = ?").run(bonusId, user.id);
  refresh();
}
