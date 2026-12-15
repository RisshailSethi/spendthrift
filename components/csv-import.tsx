"use client";

import { useMemo, useState } from "react";
import { addSpendEntries } from "@/app/(app)/cards/actions";
import { buildImportRows, guessMapping, parseCsv, type CsvMapping } from "@/lib/csv";
import { formatDate } from "@/lib/dates";
import { money } from "@/lib/format";
import type { SpendEntry } from "@/lib/types";
import { Badge, buttonClass, cx } from "./ui";

/** Statement CSV → column mapping → preview → spend entries. Everything happens in the browser. */
export function CsvImport({ cardId, existing, onDone }: { cardId: number; existing: SpendEntry[]; onDone: () => void }) {
  const [rows, setRows] = useState<string[][] | null>(null);
  const [fileName, setFileName] = useState("");
  const [mapping, setMapping] = useState<CsvMapping | null>(null);
  const [overrides, setOverrides] = useState<Record<number, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  const preview = useMemo(() => (rows && mapping ? buildImportRows(rows, mapping, existing) : []), [rows, mapping, existing]);
  const selected = preview.filter((r) => overrides[r.line] ?? r.include);
  const total = selected.reduce((s, r) => s + (r.amount ?? 0), 0);
  const columns = rows ? Math.max(...rows.slice(0, 20).map((r) => r.length)) : 0;
  const header = rows?.[0] ?? [];
  const colLabel = (i: number) => (mapping?.hasHeader && header[i] ? header[i] : `Column ${i + 1}`);

  async function onFile(file: File) {
    setError(null);
    const parsed = parseCsv(await file.text());
    if (parsed.length === 0) return setError("That file has no rows.");
    setRows(parsed);
    setFileName(file.name);
    setMapping(guessMapping(parsed));
    setOverrides({});
  }

  function save() {
    const entries = selected
      .filter((r) => r.date && r.amount !== null)
      .map((r) => ({ date: r.date!, amount: r.amount!, note: r.description || null, source: "csv" as const }));
    if (!entries.length) return setError("Nothing is selected.");
    addSpendEntries(cardId, entries);
    onDone();
  }

  const select = (key: keyof CsvMapping, label: string, optional = false) => (
    <div>
      <label className="label" htmlFor={`csv-${key}`}>{label}</label>
      <select
        id={`csv-${key}`}
        className="input"
        value={mapping?.[key] === null ? "" : String(mapping?.[key])}
        onChange={(e) => setMapping((m) => m && { ...m, [key]: e.target.value === "" ? null : Number(e.target.value) })}
      >
        {optional && <option value="">None</option>}
        {Array.from({ length: columns }, (_, i) => (
          <option key={i} value={i}>{colLabel(i)}</option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="space-y-4">
      <div>
        <label className="label" htmlFor="csv-file">Statement CSV</label>
        <input
          id="csv-file"
          type="file"
          accept=".csv,text/csv,text/plain"
          className="block w-full text-sm text-stone-600 file:mr-3 file:rounded-lg file:border-0 file:bg-stone-100 file:px-3 file:py-2 file:text-sm file:font-medium"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void onFile(f);
          }}
        />
        <p className="hint">Download it from your bank&apos;s website. The file is read in this browser and never uploaded.</p>
      </div>

      {rows && mapping && (
        <>
          <div className="rounded-xl border border-stone-200 p-4">
            <p className="text-sm font-medium text-stone-900">Match the columns in {fileName}</p>
            <label className="mt-2 inline-flex items-center gap-2 text-sm text-stone-600">
              <input
                type="checkbox"
                checked={mapping.hasHeader}
                onChange={(e) => setMapping({ ...mapping, hasHeader: e.target.checked })}
                className="h-4 w-4 accent-brand-600"
              />
              First row is a header
            </label>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {select("date", "Date")}
              {select("description", "Description")}
              {select("amount", "Amount (or debit)")}
              {select("credit", "Credit column", true)}
              <div>
                <label className="label" htmlFor="csv-sign">Purchases appear as</label>
                <select
                  id="csv-sign"
                  className="input"
                  value={mapping.purchases}
                  onChange={(e) => setMapping({ ...mapping, purchases: e.target.value as CsvMapping["purchases"] })}
                >
                  <option value="positive">Positive amounts (e.g. 25.00)</option>
                  <option value="negative">Negative amounts (e.g. -25.00)</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="csv-order">Date format</label>
                <select
                  id="csv-order"
                  className="input"
                  value={mapping.dateOrder}
                  onChange={(e) => setMapping({ ...mapping, dateOrder: e.target.value as CsvMapping["dateOrder"] })}
                >
                  <option value="ymd">Year first (2026-12-31)</option>
                  <option value="mdy">Month first (12/31/2026)</option>
                  <option value="dmy">Day first (31/12/2026)</option>
                </select>
              </div>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-medium text-stone-900">Preview</p>
              <p className="text-xs text-stone-500">
                {selected.length} of {preview.length} rows selected · {money(total, { cents: true })}
              </p>
            </div>
            <p className="mt-1 text-xs text-stone-500">Payments, refunds and duplicates of entries you already have start unticked.</p>
            <ul className="mt-2 max-h-80 divide-y divide-stone-100 overflow-y-auto rounded-xl border border-stone-200">
              {preview.map((r) => {
                const checked = overrides[r.line] ?? r.include;
                return (
                  <li key={r.line} className={cx("flex items-start gap-3 px-3 py-2 text-sm", !checked && "bg-stone-50")}>
                    <input
                      type="checkbox"
                      aria-label={`Include line ${r.line}`}
                      checked={checked}
                      disabled={!!r.error}
                      onChange={(e) => setOverrides((o) => ({ ...o, [r.line]: e.target.checked }))}
                      className="mt-1 h-4 w-4 accent-brand-600"
                    />
                    <div className="min-w-0 flex-1">
                      <p className={cx("truncate", checked ? "text-stone-900" : "text-stone-500")}>{r.description || "(no description)"}</p>
                      <p className="text-xs text-stone-500">
                        {r.error ?? formatDate(r.date)}
                        {r.duplicate && <Badge tone="amber" className="ml-2">Duplicate</Badge>}
                        {r.isCredit && <Badge tone="gray" className="ml-2">Payment / refund</Badge>}
                      </p>
                    </div>
                    <span className={cx("whitespace-nowrap font-medium", (r.amount ?? 0) < 0 ? "text-emerald-700" : "text-stone-900")}>
                      {r.amount !== null ? money(r.amount, { cents: true }) : "—"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className={buttonClass("secondary")} onClick={onDone}>
              Cancel
            </button>
            <button type="button" className={buttonClass("primary")} onClick={save} disabled={!selected.length}>
              Add {selected.length} {selected.length === 1 ? "entry" : "entries"}
            </button>
          </div>
        </>
      )}
      {!rows && error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}
