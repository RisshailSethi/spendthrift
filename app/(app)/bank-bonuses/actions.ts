import { getPlayers } from "@/lib/data";
import { todayISO } from "@/lib/dates";
import { date, id, num, str } from "@/lib/form";
import { mutate, newId } from "@/lib/store";
import type { ActionState, BankBonus } from "@/lib/types";

export async function saveBankBonus(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const bank = str(fd, "bank", 80);
  if (!bank) return { error: "Enter the bank." };
  const amount = num(fd, "bonus_amount");
  if (amount === null || amount < 0) return { error: "Enter the bonus amount." };
  const link = str(fd, "link", 500);
  if (link && !/^https?:\/\//i.test(link)) return { error: "Links need to start with http:// or https://" };
  const players = getPlayers();
  const fields: Omit<BankBonus, "id"> = {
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
  const existing = id(fd, "bonus_id");
  mutate((d) => {
    const current = existing ? d.bankBonuses.find((b) => b.id === existing) : undefined;
    if (current) Object.assign(current, fields);
    else d.bankBonuses.push({ ...fields, id: newId(d) });
  });
  return { ok: true };
}

export async function markBankBonus(fd: FormData) {
  const bonusId = id(fd);
  const field = str(fd, "field");
  if (!bonusId || (field !== "bonus_received_date" && field !== "closed_date")) return;
  mutate((d) => {
    const b = d.bankBonuses.find((x) => x.id === bonusId);
    if (b) b[field] = todayISO();
  });
}

export async function deleteBankBonus(fd: FormData) {
  const bonusId = id(fd);
  if (bonusId) mutate((d) => void (d.bankBonuses = d.bankBonuses.filter((b) => b.id !== bonusId)));
}
