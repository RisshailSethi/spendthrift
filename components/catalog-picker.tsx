"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CardArt } from "./card-art";
import { ArrowRightIcon, SearchIcon } from "./icons";

export interface PickerCard {
  slug: string;
  name: string;
  issuer: string;
  issuerId: string;
  network: string;
  art: [string, string];
  fee: string;
  bonus: string;
}

export function CatalogPicker({ cards, issuers, status }: { cards: PickerCard[]; issuers: { id: string; name: string }[]; status?: string }) {
  const [query, setQuery] = useState("");
  const [issuer, setIssuer] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cards.filter(
      (c) => (!issuer || c.issuerId === issuer) && (!q || `${c.name} ${c.issuer}`.toLowerCase().includes(q))
    );
  }, [cards, query, issuer]);

  const suffix = status ? `&status=${status}` : "";

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <SearchIcon size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Canadian cards, e.g. Cobalt or Aeroplan"
            className="input pl-9"
            aria-label="Search cards"
          />
        </div>
        <select value={issuer} onChange={(e) => setIssuer(e.target.value)} className="input sm:w-52" aria-label="Filter by issuer">
          <option value="">All issuers</option>
          {issuers.map((i) => (
            <option key={i.id} value={i.id}>{i.name}</option>
          ))}
        </select>
      </div>

      <ul className="mt-4 divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white">
        {filtered.map((c) => (
          <li key={c.slug}>
            <Link href={`/cards/new?card=${c.slug}${suffix}`} className="group flex items-center gap-4 px-4 py-3 hover:bg-stone-50">
              <CardArt from={c.art[0]} to={c.art[1]} network={c.network} size="xs" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-stone-900">{c.name}</p>
                <p className="truncate text-xs text-stone-500">
                  {c.issuer} · {c.fee} · {c.bonus}
                </p>
              </div>
              <ArrowRightIcon size={16} className="shrink-0 text-stone-300 group-hover:text-brand-600" />
            </Link>
          </li>
        ))}
        {filtered.length === 0 && <li className="px-4 py-8 text-center text-sm text-stone-500">No cards match that search.</li>}
      </ul>
      <p className="mt-4 text-sm text-stone-600">
        Can&apos;t find your card?{" "}
        <Link href={`/cards/new?card=custom${suffix}`} className="font-medium text-brand-700 hover:underline">
          Add it manually
        </Link>
      </p>
    </div>
  );
}
