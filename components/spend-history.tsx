"use client";

import { useState } from "react";
import { deleteSpendEntry, updateSpend } from "@/app/(app)/cards/actions";
import { formatDate } from "@/lib/dates";
import { money } from "@/lib/format";
import type { SpendEntry } from "@/lib/types";
import { CsvImport } from "./csv-import";
import { ActionForm, SubmitButton } from "./forms";
import { TrashIcon } from "./icons";
import { Badge, Card, CardHeader, buttonClass } from "./ui";

const PAGE = 15;

/** The card's spend log: newest first, with a manual entry form and CSV import. */
export function SpendHistory({ cardId, entries, today }: { cardId: number; entries: SpendEntry[]; today: string }) {
  const [mode, setMode] = useState<"list" | "add" | "import">("list");
  const [showAll, setShowAll] = useState(false);
  const newest = [...entries].reverse();
  const shown = showAll ? newest : newest.slice(0, PAGE);
  const total = entries.reduce((s, e) => s + e.amount, 0);

  return (
    <Card>
      <CardHeader
        title="Spend history"
        description={entries.length ? `${entries.length} ${entries.length === 1 ? "entry" : "entries"} · ${money(total)} total` : "Log purchases to track your welcome bonus."}
        action={
          mode === "list" ? (
            <div className="flex gap-2">
              <button type="button" className={buttonClass("secondary", "sm")} onClick={() => setMode("add")}>
                Add
              </button>
              <button type="button" className={buttonClass("secondary", "sm")} onClick={() => setMode("import")}>
                Import CSV
              </button>
            </div>
          ) : undefined
        }
      />
      <div className="p-5">
        {mode === "import" && <CsvImport cardId={cardId} existing={entries} onDone={() => setMode("list")} />}
        {mode === "add" && (
          <ActionForm action={updateSpend} onSuccess={() => setMode("list")} className="grid grid-cols-1 gap-3 sm:grid-cols-[140px_120px_1fr_auto] sm:items-end">
            <input type="hidden" name="card_id" value={cardId} />
            <div>
              <label className="label" htmlFor="spend-date">Date</label>
              <input id="spend-date" name="date" type="date" defaultValue={today} required className="input" />
            </div>
            <div>
              <label className="label" htmlFor="spend-amount">Amount ($)</label>
              <input id="spend-amount" name="add_spend" type="number" step="any" required className="input" />
            </div>
            <div>
              <label className="label" htmlFor="spend-note">Note</label>
              <input id="spend-note" name="note" placeholder="Optional" className="input" />
            </div>
            <div className="flex gap-2">
              <button type="button" className={buttonClass("ghost")} onClick={() => setMode("list")}>
                Cancel
              </button>
              <SubmitButton>Add</SubmitButton>
            </div>
          </ActionForm>
        )}
        {mode === "list" &&
          (entries.length === 0 ? (
            <p className="text-sm text-stone-500">No spend logged yet.</p>
          ) : (
            <>
              <ul className="divide-y divide-stone-100">
                {shown.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 py-2 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-stone-900">{e.note ?? "Purchase"}</p>
                      <p className="text-xs text-stone-500">
                        {formatDate(e.date)}
                        {e.source === "csv" && <Badge tone="gray" className="ml-2">CSV</Badge>}
                      </p>
                    </div>
                    <span className={e.amount < 0 ? "font-medium text-emerald-700" : "font-medium text-stone-900"}>{money(e.amount, { cents: true })}</span>
                    <form action={deleteSpendEntry}>
                      <input type="hidden" name="entry_id" value={e.id} />
                      <button aria-label="Delete entry" className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-red-600">
                        <TrashIcon size={14} />
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
              {newest.length > PAGE && (
                <button type="button" onClick={() => setShowAll((s) => !s)} className="mt-2 text-sm font-medium text-brand-700 hover:underline">
                  {showAll ? "Show fewer" : `Show all ${newest.length}`}
                </button>
              )}
            </>
          ))}
      </div>
    </Card>
  );
}
