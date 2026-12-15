import { buildCardView, loadViewContext } from "@/lib/cards";
import { buildDemoData } from "@/lib/demo";
import { buildReminders, toIcs } from "@/lib/ics";
import { getPlayers } from "@/lib/data";
import { id, int, str } from "@/lib/form";
import { navigate } from "@/lib/nav";
import { emptyData, getState, mutate, normalize, setState } from "@/lib/store";
import type { ActionState } from "@/lib/types";

export async function updateProfile(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const name = str(fd, "name", 80);
  if (!name) return { error: "Enter your name." };
  mutate((d) => {
    d.profile.name = name;
    d.onboarded = true;
  });
  return { ok: true, message: "Saved." };
}

export async function savePlayer(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const name = str(fd, "name", 60);
  if (!name) return { error: "Enter a name." };
  const income = int(fd, "income");
  if (income !== null && income < 0) return { error: "Income can't be negative." };
  const monthlySpend = int(fd, "monthly_spend");
  if (monthlySpend !== null && monthlySpend < 0) return { error: "Monthly spend can't be negative." };
  const monthly_spend = monthlySpend ? monthlySpend : null;
  const playerId = id(fd, "player_id");
  if (!playerId && getPlayers().length >= 6) return { error: "You can track up to 6 people." };
  mutate((d) => {
    const p = playerId ? d.players.find((x) => x.id === playerId) : undefined;
    if (p) Object.assign(p, { name, income, monthly_spend });
    else d.players.push({ id: d.nextId++, user_id: 1, name, income, monthly_spend });
  });
  return { ok: true, message: "Saved." };
}

export async function removePlayer(fd: FormData) {
  const playerId = id(fd, "player_id");
  const players = getPlayers();
  const keep = players.find((p) => p.id !== playerId);
  if (!playerId || !keep || !players.some((p) => p.id === playerId)) return;
  mutate((d) => {
    // Hand the person's records to the first remaining household member, then remove them.
    for (const list of [d.cards, d.inquiries, d.scores, d.balances, d.redemptions, d.referrals, d.bankBonuses]) {
      list.forEach((x) => x.player_id === playerId && (x.player_id = keep.id));
    }
    d.players = d.players.filter((p) => p.id !== playerId);
  });
}

/** Builds the reminders that "Export reminders (.ics)" will download. */
export function reminderEvents() {
  const ctx = loadViewContext(1);
  return buildReminders(ctx.allCards.map((c) => buildCardView(c, ctx)), ctx.today);
}

/** Downloads deadlines, window openings, fees and retention-call reminders as an .ics file. */
export function exportReminders() {
  const blob = new Blob([toIcs(reminderEvents())], { type: "text/calendar" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `spendthrift-reminders-${new Date().toISOString().slice(0, 10)}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Downloads everything as a JSON backup file. */
export function exportData() {
  const blob = new Blob([JSON.stringify(getState(), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `spendthrift-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importData(file: File): Promise<ActionState> {
  try {
    const data = normalize(JSON.parse(await file.text()));
    setState({ ...data, onboarded: true });
    return { ok: true, message: "Backup restored." };
  } catch (err) {
    return { error: err instanceof Error && err.message.startsWith("Not a") ? err.message : "That file isn't a SpendThrift backup." };
  }
}

export function loadDemo() {
  setState(buildDemoData());
  navigate("/dashboard");
}

export function startFresh(name: string) {
  setState({ ...emptyData(name), onboarded: true });
  navigate("/dashboard");
}

export async function resetAll(fd: FormData) {
  if (str(fd, "confirm") !== "DELETE") return;
  setState(emptyData());
  navigate("/dashboard");
}
