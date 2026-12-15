"use client";

import { addRetentionOffer, removeRetentionOffer, switchProduct } from "@/app/(app)/cards/actions";
import { formatDate } from "@/lib/dates";
import type { CatalogCard, UserCard } from "@/lib/types";
import { ModalForm } from "./forms";
import { TrashIcon } from "./icons";
import { Badge, Card } from "./ui";

/** Retention offers and product switches for one card. */
export function CardLifecycle({ card, catalog, today }: { card: UserCard; catalog: Map<string, CatalogCard>; today: string }) {
  const name = (slug: string | null) => (slug ? catalog.get(slug)?.name ?? slug : "a card not in the catalog");
  const switchTargets = [...catalog.values()]
    .filter((c) => c.issuer_id === card.issuer_id && c.kind === card.kind && c.slug !== card.catalog_slug)
    .sort((a, b) => a.name.localeCompare(b.name));
  const canAct = card.status === "active";

  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold text-stone-900">Retention &amp; product switches</h2>

      <h3 className="mt-4 text-xs font-medium uppercase tracking-wide text-stone-500">Retention offers</h3>
      {card.retention_offers.length ? (
        <ul className="mt-2 space-y-2 text-sm">
          {card.retention_offers.map((o, i) => (
            <li key={`${o.date}-${i}`} className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-stone-900">{o.offer}</p>
                <p className="text-xs text-stone-500">
                  {formatDate(o.date)} <Badge tone={o.accepted ? "green" : "gray"} className="ml-1">{o.accepted ? "Accepted" : "Declined"}</Badge>
                </p>
              </div>
              <form action={removeRetentionOffer}>
                <input type="hidden" name="card_id" value={card.id} />
                <input type="hidden" name="index" value={i} />
                <button aria-label="Remove retention offer" className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-red-600">
                  <TrashIcon size={14} />
                </button>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-stone-500">None logged.</p>
      )}

      <h3 className="mt-4 text-xs font-medium uppercase tracking-wide text-stone-500">Product switches</h3>
      {card.product_changes.length ? (
        <ul className="mt-2 space-y-1 text-sm text-stone-700">
          {card.product_changes.map((p, i) => (
            <li key={`${p.date}-${i}`}>
              {formatDate(p.date)}: {name(p.from_slug)} → {name(p.to_slug)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-stone-500">None.</p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <ModalForm label="Log offer" title="Log a retention offer" action={addRetentionOffer} variant="secondary" size="sm" submitLabel="Save">
          <input type="hidden" name="card_id" value={card.id} />
          <div>
            <label className="label" htmlFor="ret-date">Date</label>
            <input id="ret-date" name="date" type="date" defaultValue={today} required className="input" />
          </div>
          <div>
            <label className="label" htmlFor="ret-offer">What they offered</label>
            <input id="ret-offer" name="offer" required placeholder="e.g. 10,000 points after $1,000 spend" className="input" />
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-stone-600">
            <input type="checkbox" name="accepted" className="h-4 w-4 accent-brand-600" /> I accepted it
          </label>
        </ModalForm>
        {canAct && switchTargets.length > 0 && (
          <ModalForm label="Switch product" title="Record a product switch" action={switchProduct} variant="secondary" size="sm" submitLabel="Save switch" icon={false}>
            <input type="hidden" name="card_id" value={card.id} />
            <p className="text-sm text-stone-600">
              The account stays open with its original approval date. The card&apos;s name, program and fee change to the new product.
            </p>
            <div>
              <label className="label" htmlFor="pc-to">Switched to</label>
              <select id="pc-to" name="to_slug" required className="input" defaultValue="">
                <option value="" disabled>Choose a card</option>
                {switchTargets.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="pc-date">Date of the switch</label>
              <input id="pc-date" name="date" type="date" defaultValue={today} required className="input" />
            </div>
          </ModalForm>
        )}
      </div>
    </Card>
  );
}
