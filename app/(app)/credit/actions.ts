import { getPlayers } from "@/lib/data";
import { todayISO } from "@/lib/dates";
import { bool, date, id, int, str } from "@/lib/form";
import { mutate, newId } from "@/lib/store";
import type { ActionState } from "@/lib/types";

function playerFor(fd: FormData) {
  const players = getPlayers();
  return players.find((p) => p.id === id(fd, "player_id"))?.id ?? players[0]?.id ?? null;
}

export async function logScore(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const equifax = int(fd, "equifax");
  const transunion = int(fd, "transunion");
  if (equifax === null && transunion === null) return { error: "Enter at least one score." };
  for (const s of [equifax, transunion]) {
    if (s !== null && (s < 300 || s > 900)) return { error: "Canadian credit scores range from 300 to 900." };
  }
  mutate((d) => {
    d.scores.push({ id: newId(d), player_id: playerFor(fd), date: date(fd, "date") ?? todayISO(), equifax, transunion, source: str(fd, "source", 80) });
  });
  return { ok: true };
}

export async function deleteScore(fd: FormData) {
  const scoreId = id(fd);
  if (scoreId) mutate((d) => void (d.scores = d.scores.filter((s) => s.id !== scoreId)));
}

export async function logInquiry(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const lender = str(fd, "lender", 120);
  if (!lender) return { error: "Who pulled your credit?" };
  mutate((d) => {
    d.inquiries.push({
      id: newId(d),
      user_id: 1,
      player_id: playerFor(fd),
      user_card_id: null,
      lender,
      reason: str(fd, "reason", 200),
      date: date(fd, "date") ?? todayISO(),
      equifax: bool(fd, "equifax"),
      transunion: bool(fd, "transunion"),
    });
  });
  return { ok: true };
}

export async function deleteInquiry(fd: FormData) {
  const inquiryId = id(fd);
  if (inquiryId) mutate((d) => void (d.inquiries = d.inquiries.filter((i) => i.id !== inquiryId)));
}
