import { getPlayers, getPrograms } from "@/lib/data";
import { todayISO } from "@/lib/dates";
import { date, id, num, str } from "@/lib/form";
import { mutate, newId } from "@/lib/store";
import type { ActionState } from "@/lib/types";

export async function saveBalance(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const programId = str(fd, "program_id");
  const balance = num(fd, "balance");
  if (!programId || !getPrograms().some((p) => p.id === programId)) return { error: "Choose a rewards program." };
  if (balance === null || balance < 0) return { error: "Enter a balance of 0 or more." };
  const players = getPlayers();
  const playerId = players.find((p) => p.id === id(fd, "player_id"))?.id ?? players[0]?.id ?? null;
  mutate((d) => {
    d.balances.push({ id: newId(d), player_id: playerId, program_id: programId, balance: Math.round(balance), as_of: date(fd, "as_of") ?? todayISO() });
  });
  return { ok: true };
}

export async function removeProgram(fd: FormData) {
  const programId = str(fd, "program_id");
  const playerId = id(fd, "player_id");
  if (!programId) return;
  mutate((d) => {
    d.balances = d.balances.filter((b) => !(b.program_id === programId && b.player_id === playerId));
  });
}

export async function saveValuations(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const programs = getPrograms();
  mutate((d) => {
    const next: Record<string, number> = {};
    for (const p of programs) {
      const value = num(fd, `cpp_${p.id}`);
      if (value !== null && value > 0 && Math.abs(value - p.cpp) >= 1e-9) next[p.id] = Math.min(value, 100);
    }
    d.valuations = next;
  });
  return { ok: true, message: "Valuations saved." };
}

export async function resetValuations() {
  mutate((d) => {
    d.valuations = {};
  });
}
