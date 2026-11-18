import { getPlayers, getPrograms, getUserCard } from "@/lib/data";
import { todayISO } from "@/lib/dates";
import { date, id, int, str } from "@/lib/form";
import { mutate, newId } from "@/lib/store";
import type { ActionState } from "@/lib/types";

export async function logReferral(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const cardId = id(fd, "user_card_id");
  const card = cardId ? getUserCard(1, cardId) : null;
  const cardName = card?.name ?? str(fd, "card_name", 120);
  if (!cardName) return { error: "Choose the card you referred someone to." };
  const points = int(fd, "points");
  if (points === null || points < 0) return { error: "Enter the points you earned (0 if pending)." };
  const programId = str(fd, "program_id") ?? card?.program_id ?? null;
  if (programId && !getPrograms().some((p) => p.id === programId)) return { error: "Unknown program." };
  const players = getPlayers();
  const playerId = players.find((p) => p.id === id(fd, "player_id"))?.id ?? card?.player_id ?? players[0]?.id ?? null;
  mutate((d) => {
    d.referrals.push({
      id: newId(d),
      player_id: playerId,
      user_card_id: card?.id ?? null,
      card_name: cardName,
      referred_name: str(fd, "referred_name", 120),
      date: date(fd, "date") ?? todayISO(),
      points,
      program_id: programId,
      notes: str(fd, "notes", 1000),
    });
  });
  return { ok: true };
}

export async function deleteReferral(fd: FormData) {
  const referralId = id(fd);
  if (referralId) mutate((d) => void (d.referrals = d.referrals.filter((r) => r.id !== referralId)));
}
