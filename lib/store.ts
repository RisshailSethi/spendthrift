// Browser-side storage for everything a visitor enters. Data lives in
// localStorage on their device only — there is no server or account.
import type {
  BankBonus,
  CreditScore,
  Inquiry,
  Player,
  PointBalance,
  Redemption,
  Referral,
  UserCard,
} from "./types";

export interface AppData {
  version: 1;
  onboarded: boolean;
  profile: { name: string };
  players: Player[];
  cards: UserCard[];
  inquiries: Inquiry[];
  scores: CreditScore[];
  balances: PointBalance[];
  /** program id → cents per point, only where the user changed the default */
  valuations: Record<string, number>;
  redemptions: Redemption[];
  referrals: Referral[];
  bankBonuses: BankBonus[];
  nextId: number;
}

const KEY = "spendthrift:v1";

export function emptyData(name = ""): AppData {
  return {
    version: 1,
    onboarded: false,
    profile: { name },
    players: [{ id: 1, user_id: 1, name: name || "You", income: null }],
    cards: [],
    inquiries: [],
    scores: [],
    balances: [],
    valuations: {},
    redemptions: [],
    referrals: [],
    bankBonuses: [],
    nextId: 2,
  };
}

const LIST_KEYS = ["players", "cards", "inquiries", "scores", "balances", "redemptions", "referrals", "bankBonuses"] as const;

/** Accepts stored or imported JSON and fills in anything missing. Throws on data that isn't SpendThrift's. */
export function normalize(raw: unknown): AppData {
  if (!raw || typeof raw !== "object") throw new Error("Not a SpendThrift backup.");
  const r = raw as Partial<AppData>;
  if (r.version !== 1 || !Array.isArray(r.players)) throw new Error("Not a SpendThrift backup.");
  const base = emptyData();
  const data: AppData = {
    ...base,
    ...r,
    profile: { name: typeof r.profile?.name === "string" ? r.profile.name : "" },
    valuations: r.valuations && typeof r.valuations === "object" ? r.valuations : {},
  } as AppData;
  for (const k of LIST_KEYS) if (!Array.isArray(data[k])) (data[k] as unknown[]) = [];
  if (!data.players.length) data.players = base.players;
  const maxId = Math.max(1, ...LIST_KEYS.flatMap((k) => (data[k] as { id: number }[]).map((x) => Number(x.id) || 0)));
  data.nextId = Math.max(Number(data.nextId) || 0, maxId + 1);
  return data;
}

let state: AppData | null = null;
const listeners = new Set<() => void>();

function load(): AppData {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch {
    // unreadable or blocked storage: start fresh in memory
  }
  return emptyData();
}

export function getState(): AppData {
  if (!state) state = load();
  return state;
}

export function setState(next: AppData) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage full or blocked: keep working in memory
  }
  listeners.forEach((l) => l());
}

/** Applies a change to a copy of the data, then saves and notifies. */
export function mutate(fn: (draft: AppData) => void) {
  const draft = structuredClone(getState());
  fn(draft);
  setState(draft);
}

export function newId(d: AppData): number {
  const id = d.nextId;
  d.nextId += 1;
  return id;
}

export const nowStamp = () => new Date().toISOString().replace("T", " ").slice(0, 19);

export function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      state = load();
      listeners.forEach((l) => l());
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}
