"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CardArt } from "./card-art";
import { SearchIcon } from "./icons";
import { Badge, buttonClass, cx, type Tone } from "./ui";

export interface ExploreCard {
  slug: string;
  name: string;
  issuer: string;
  issuerId: string;
  network: string;
  networkLabel: string;
  tier: string | null;
  kind: "personal" | "business";
  programKind: string;
  fee: number;
  feeWaived: boolean;
  bonusLabel: string;
  bonusValue: number;
  firstYear: number;
  summary: string;
  fx: number;
  art: [string, string];
  elig: { state: string; label: string; detail: string; cautions: string[] };
  planned: boolean;
  expires: string | null;
}

const TYPES = [
  { key: "", label: "All" },
  { key: "bank", label: "Flexible points" },
  { key: "airline", label: "Airline" },
  { key: "hotel", label: "Hotel" },
  { key: "cashback", label: "Cash back" },
];

const FEES = [
  { key: "", label: "Any fee" },
  { key: "free", label: "No annual fee" },
  { key: "waived", label: "First year free" },
  { key: "mid", label: "Under $200" },
  { key: "premium", label: "Premium ($200+)" },
];

const SORTS = [
  { key: "first", label: "First-year value" },
  { key: "bonus", label: "Bonus value" },
  { key: "fee", label: "Lowest fee" },
  { key: "name", label: "Name" },
];

const ELIG_TONE: Record<string, Tone> = { eligible: "green", cooldown: "amber", held: "blue", once: "gray" };

const money = (n: number) =>
  new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 }).format(n);

export function ExploreList({
  cards,
  issuers,
  playerId,
  planAction,
}: {
  cards: ExploreCard[];
  issuers: { id: string; name: string }[];
  playerId: number | null;
  planAction: (fd: FormData) => Promise<void>;
}) {
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [issuer, setIssuer] = useState("");
  const [fee, setFee] = useState("");
  const [kind, setKind] = useState("personal");
  const [noFx, setNoFx] = useState(false);
  const [eligibleOnly, setEligibleOnly] = useState(false);
  const [sort, setSort] = useState("first");

  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    const filtered = cards.filter((c) => {
      if (query && !`${c.name} ${c.issuer} ${c.bonusLabel}`.toLowerCase().includes(query)) return false;
      if (type && (type === "cashback" ? c.programKind !== "cashback" && c.programKind !== "retail" : c.programKind !== type)) return false;
      if (issuer && c.issuerId !== issuer) return false;
      if (kind && c.kind !== kind) return false;
      if (noFx && c.fx > 0) return false;
      if (eligibleOnly && c.elig.state !== "eligible") return false;
      if (fee === "free" && c.fee > 0) return false;
      if (fee === "waived" && !(c.fee === 0 || c.feeWaived)) return false;
      if (fee === "mid" && c.fee >= 200) return false;
      if (fee === "premium" && c.fee < 200) return false;
      return true;
    });
    return filtered.sort((a, b) => {
      if (sort === "bonus") return b.bonusValue - a.bonusValue;
      if (sort === "fee") return a.fee - b.fee || b.firstYear - a.firstYear;
      if (sort === "name") return a.name.localeCompare(b.name);
      return b.firstYear - a.firstYear;
    });
  }, [cards, q, type, issuer, fee, kind, noFx, eligibleOnly, sort]);

  return (
    <div>
      <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-card">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <SearchIcon size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search cards or programs" className="input pl-9" aria-label="Search cards" />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:flex">
            <select value={issuer} onChange={(e) => setIssuer(e.target.value)} className="input md:w-40" aria-label="Issuer">
              <option value="">All issuers</option>
              {issuers.map((i) => (
                <option key={i.id} value={i.id}>{i.name}</option>
              ))}
            </select>
            <select value={fee} onChange={(e) => setFee(e.target.value)} className="input md:w-40" aria-label="Annual fee">
              {FEES.map((f) => (
                <option key={f.key} value={f.key}>{f.label}</option>
              ))}
            </select>
            <select value={kind} onChange={(e) => setKind(e.target.value)} className="input md:w-36" aria-label="Card type">
              <option value="personal">Personal</option>
              <option value="business">Business</option>
              <option value="">Personal + business</option>
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="input md:w-52" aria-label="Sort by">
              {SORTS.map((s) => (
                <option key={s.key} value={s.key}>Sort: {s.label}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="-mx-1 flex gap-1 overflow-x-auto px-1">
            {TYPES.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setType(t.key)}
                className={cx(
                  "whitespace-nowrap rounded-full px-3 py-1 text-sm font-medium transition",
                  type === t.key ? "bg-ink text-white" : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-4 text-sm text-stone-600">
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={eligibleOnly} onChange={(e) => setEligibleOnly(e.target.checked)} className="h-4 w-4 accent-brand-600" />
              Eligible only
            </label>
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={noFx} onChange={(e) => setNoFx(e.target.checked)} className="h-4 w-4 accent-brand-600" />
              No FX fees
            </label>
          </div>
        </div>
      </div>

      <p className="mt-4 text-sm text-stone-500">
        {list.length} {list.length === 1 ? "card" : "cards"}
      </p>

      <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.map((c) => (
          <article key={c.slug} className="flex flex-col rounded-2xl border border-stone-200/80 bg-white p-5 shadow-card">
            <div className="flex items-start gap-3">
              <CardArt from={c.art[0]} to={c.art[1]} network={c.network} size="sm" />
              <div className="min-w-0 flex-1">
                <Link href={`/explore/${c.slug}`} className="font-semibold leading-snug text-stone-900 hover:text-brand-700">
                  {c.name}
                </Link>
                <p className="mt-0.5 text-xs text-stone-500">
                  {c.issuer} · {c.networkLabel}
                  {c.tier ? ` · ${c.tier}` : ""}
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge tone={ELIG_TONE[c.elig.state] ?? "gray"}>{c.elig.label}</Badge>
              {c.elig.cautions.length > 0 && <Badge tone="amber">Check details</Badge>}
              {c.fx === 0 && <Badge tone="blue">No FX fees</Badge>}
              {c.planned && <Badge tone="violet">In your plan</Badge>}
            </div>
            <p className="mt-3 line-clamp-3 flex-1 text-sm leading-6 text-stone-600">{c.summary}</p>
            <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-stone-100 pt-4 text-center">
              <div>
                <dt className="text-[11px] text-stone-500">Bonus</dt>
                <dd className="text-sm font-semibold text-stone-900">{money(c.bonusValue)}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-stone-500">Annual fee</dt>
                <dd className="text-sm font-semibold text-stone-900">
                  {c.fee ? money(c.fee) : "$0"}
                  {c.feeWaived && <span className="block text-[11px] font-normal text-emerald-700">yr 1 free</span>}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-stone-500">First year</dt>
                <dd className={cx("text-sm font-semibold", c.firstYear >= 0 ? "text-brand-700" : "text-red-600")}>{money(c.firstYear)}</dd>
              </div>
            </dl>
            <div className="mt-4 flex gap-2">
              <Link href={`/explore/${c.slug}`} className={buttonClass("secondary", "sm", "flex-1")}>
                Details
              </Link>
              {!c.planned && c.elig.state !== "held" && (
                <form action={planAction} className="flex-1">
                  <input type="hidden" name="slug" value={c.slug} />
                  {playerId && <input type="hidden" name="player_id" value={playerId} />}
                  <button type="submit" className={buttonClass("primary", "sm", "w-full")}>
                    Add to plan
                  </button>
                </form>
              )}
            </div>
          </article>
        ))}
      </div>
      {list.length === 0 && (
        <div className="mt-6 rounded-2xl border border-dashed border-stone-300 bg-white/60 px-6 py-10 text-center text-sm text-stone-500">
          No cards match these filters.
        </div>
      )}
    </div>
  );
}
