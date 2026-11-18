import { getPlayers, getPrograms } from "@/lib/data";
import { todayISO } from "@/lib/dates";
import { date, id, num, str } from "@/lib/form";
import { mutate, newId } from "@/lib/store";
import type { ActionState } from "@/lib/types";

export async function logRedemption(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const programId = str(fd, "program_id");
  const points = num(fd, "points");
  const cash = num(fd, "cash_price");
  const fees = num(fd, "fees") ?? 0;
  const description = str(fd, "description", 200) ?? "Redemption";
  if (!programId || !getPrograms().some((p) => p.id === programId)) return { error: "Choose a program." };
  if (!points || points <= 0) return { error: "Enter how many points you used." };
  if (cash === null || cash < 0) return { error: "Enter the cash price you'd otherwise pay." };
  if (fees < 0) return { error: "Taxes and fees can't be negative." };
  const players = getPlayers();
  const playerId = players.find((p) => p.id === id(fd, "player_id"))?.id ?? players[0]?.id ?? null;
  mutate((d) => {
    d.redemptions.push({
      id: newId(d),
      player_id: playerId,
      program_id: programId,
      date: date(fd, "date") ?? todayISO(),
      description,
      points: Math.round(points),
      fees,
      cash_price: cash,
      notes: str(fd, "notes", 1000),
    });
  });
  return { ok: true, message: "Added to your redemption log." };
}

export async function deleteRedemption(fd: FormData) {
  const redemptionId = id(fd);
  if (!redemptionId) return;
  mutate((d) => {
    d.redemptions = d.redemptions.filter((r) => r.id !== redemptionId);
  });
}
