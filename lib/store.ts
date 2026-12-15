// Browser-side storage for everything a visitor enters. Data lives in
// localStorage on their device only — there is no server or account.
import type {
  BankBonus,
  CreditScore,
  Inquiry,
  Player,
  PointBalance,
  ProductChange,
  Redemption,
  Referral,
  RetentionOffer,
  SpendEntry,
  UserCard,
} from "./types";

export const DATA_VERSION = 2;

export interface AppData {
  version: 2;
  onboarded: boolean;
  profile: { name: string };
  players: Player[];
  cards: UserCard[];
  /** Spend log for welcome bonuses. A card's spend is the sum of its entries. */
  spend: SpendEntry[];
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

// The storage key predates schema versions; the version lives inside the data.
const KEY = "spendthrift:v1";

export function emptyData(name = ""): AppData {
  return {
    version: 2,
    onboarded: false,
    profile: { name },
    players: [{ id: 1, user_id: 1, name: name || "You", income: null, monthly_spend: null }],
    cards: [],
    spend: [],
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

const LIST_KEYS = ["players", "cards", "spend", "inquiries", "scores", "balances", "redemptions", "referrals", "bankBonuses"] as const;

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const text = (x: unknown): string | null => (typeof x === "string" && x.trim() ? x.trim() : null);
const isoDay = (x: unknown): string | null => (typeof x === "string" && /^\d{4}-\d{2}-\d{2}/.test(x) ? x.slice(0, 10) : null);

function appendNote(notes: unknown, label: string, value: string | null): string | null {
  const base = text(notes);
  if (!value) return base;
  const line = `${label}: ${value}`;
  return base ? `${base}\n\n${line}` : line;
}

/**
 * v1 → v2: each card's `spend_progress` number becomes one "opening balance"
 * spend entry dated on approval, and the free-text `retention_offers` and
 * `product_change` fields move into the card's notes (the new structured
 * lists start empty). Nothing else changes shape.
 */
function migrateV1(r: Record<string, unknown>): Record<string, unknown> {
  let nextId = Number(r.nextId) || 0;
  const cards = Array.isArray(r.cards) ? r.cards.filter(isObj) : [];
  const maxId = Math.max(
    0,
    ...LIST_KEYS.flatMap((k) => (Array.isArray(r[k]) ? (r[k] as unknown[]) : []).map((x) => (isObj(x) ? Number(x.id) || 0 : 0)))
  );
  nextId = Math.max(nextId, maxId + 1);
  const spend: SpendEntry[] = [];
  const migratedCards = cards.map((c) => {
    const { spend_progress, retention_offers, product_change, ...rest } = c;
    const amount = Number(spend_progress) || 0;
    if (amount > 0) {
      spend.push({
        id: nextId++,
        user_card_id: Number(c.id),
        date: isoDay(c.approved_date) ?? isoDay(c.applied_date) ?? isoDay(c.created_at) ?? new Date().toISOString().slice(0, 10),
        amount: Math.round(amount * 100) / 100,
        note: "Opening balance (carried over from the old spend total)",
        source: "manual",
      });
    }
    let notes = appendNote(rest.notes, "Retention offers", text(retention_offers));
    notes = appendNote(notes, "Product switched to", text(product_change));
    return { ...rest, notes, retention_offers: [], product_changes: [] };
  });
  return { ...r, version: 2, cards: migratedCards, spend, nextId };
}

function normalizeCard(c: UserCard): UserCard {
  const offers = Array.isArray(c.retention_offers) ? c.retention_offers : [];
  const changes = Array.isArray(c.product_changes) ? c.product_changes : [];
  return {
    ...c,
    milestones: Array.isArray(c.milestones) ? c.milestones : [],
    retention_offers: offers
      .filter(isObj)
      .map((o): RetentionOffer => ({ date: isoDay(o.date) ?? "", offer: String(o.offer ?? ""), accepted: !!o.accepted })),
    product_changes: changes
      .filter(isObj)
      .map((p): ProductChange => ({ date: isoDay(p.date) ?? "", from_slug: text(p.from_slug), to_slug: String(p.to_slug ?? "") }))
      .filter((p) => p.to_slug),
  };
}

/**
 * Accepts stored or imported JSON (any version from 1 up) and fills in anything
 * missing. Throws on data that isn't SpendThrift's. Version 1 backups must stay
 * readable forever.
 */
export function normalize(raw: unknown): AppData {
  if (!isObj(raw) || !Array.isArray(raw.players)) throw new Error("Not a SpendThrift backup.");
  let r: Record<string, unknown> = raw;
  if (r.version === 1) r = migrateV1(r);
  if (r.version !== DATA_VERSION) {
    throw new Error(
      typeof r.version === "number" && r.version > DATA_VERSION
        ? "This backup is from a newer version of SpendThrift. Reload the page and try again."
        : "Not a SpendThrift backup."
    );
  }
  const base = emptyData();
  const data = {
    ...base,
    ...r,
    version: 2,
    profile: { name: isObj(r.profile) && typeof r.profile.name === "string" ? r.profile.name : "" },
    valuations: isObj(r.valuations) ? r.valuations : {},
  } as AppData;
  for (const k of LIST_KEYS) if (!Array.isArray(data[k])) (data[k] as unknown[]) = [];
  if (!data.players.length) data.players = base.players;
  data.players = data.players.map((p) => ({
    ...p,
    income: p.income ?? null,
    monthly_spend: typeof p.monthly_spend === "number" && p.monthly_spend > 0 ? p.monthly_spend : null,
  }));
  data.cards = data.cards.map(normalizeCard);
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
