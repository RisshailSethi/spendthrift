"use client";

import { useMemo, useState } from "react";
import { ActionForm, SubmitButton } from "./forms";
import { PlusIcon, TrashIcon } from "./icons";
import { Badge, cx } from "./ui";
import type { ActionState } from "@/lib/types";

interface ProgramLite {
  id: string;
  name: string;
  short: string;
  cpp: number;
  kind: string;
}

interface Transfer {
  from: string;
  to: string;
  ratio: number;
  label: string;
  notes: string | null;
}

const money = (n: number, cents = false) =>
  new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  }).format(n);
const num = (n: number) => Math.round(n).toLocaleString("en-CA");

function verdict(cpp: number, baseline: number): { label: string; tone: "green" | "amber" | "red" } {
  if (cpp >= baseline * 1.15) return { label: "Great value", tone: "green" };
  if (cpp >= baseline * 0.85) return { label: "Fair value", tone: "amber" };
  return { label: "Poor value", tone: "red" };
}

interface Option {
  program: string;
  points: string;
  fees: string;
}

export function RedemptionCalculator({
  programs,
  logAction,
}: {
  programs: ProgramLite[];
  logAction: (state: ActionState, fd: FormData) => Promise<ActionState>;
}) {
  const pointPrograms = programs.filter((p) => p.kind !== "cashback");
  const [description, setDescription] = useState("");
  const [cash, setCash] = useState("1200");
  const [options, setOptions] = useState<Option[]>([
    { program: "aeroplan", points: "60000", fees: "110" },
    { program: "avios", points: "50000", fees: "180" },
  ]);

  const cashPrice = Number(cash) || 0;
  const results = options.map((o) => {
    const program = programs.find((p) => p.id === o.program);
    const points = Number(o.points) || 0;
    const fees = Number(o.fees) || 0;
    const cpp = points > 0 ? ((cashPrice - fees) / points) * 100 : 0;
    return { o, program, points, fees, cpp, v: program ? verdict(cpp, program.cpp) : null };
  });
  const best = results.reduce<number>((bi, r, i, arr) => (r.points > 0 && (bi < 0 || r.cpp > arr[bi].cpp) ? i : bi), -1);

  const update = (i: number, patch: Partial<Option>) => setOptions((os) => os.map((o, j) => (j === i ? { ...o, ...patch } : o)));

  return (
    <div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[2fr_1fr]">
        <div>
          <label className="label" htmlFor="rc-desc">What are you booking?</label>
          <input id="rc-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. YYZ–LHR return, economy" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="rc-cash">Cash price ($)</label>
          <input id="rc-cash" type="number" min={0} value={cash} onChange={(e) => setCash(e.target.value)} className="input" />
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {results.map(({ o, program, cpp, v, points }, i) => (
          <div
            key={i}
            className={cx(
              "rounded-xl border p-4 transition",
              i === best ? "border-brand-300 bg-brand-50/40 ring-1 ring-brand-200" : "border-stone-200"
            )}
          >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1.6fr_1fr_1fr_auto] sm:items-end">
              <div className="col-span-2 sm:col-span-1">
                <label className="label text-xs">Program</label>
                <select value={o.program} onChange={(e) => update(i, { program: e.target.value })} className="input">
                  {pointPrograms.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label text-xs">Points needed</label>
                <input type="number" min={0} value={o.points} onChange={(e) => update(i, { points: e.target.value })} className="input" />
              </div>
              <div>
                <label className="label text-xs">Taxes & fees ($)</label>
                <input type="number" min={0} step="any" value={o.fees} onChange={(e) => update(i, { fees: e.target.value })} className="input" />
              </div>
              <button
                type="button"
                onClick={() => setOptions((os) => os.filter((_, j) => j !== i))}
                disabled={options.length === 1}
                className="col-span-2 flex h-10 items-center justify-center rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 sm:col-span-1 sm:px-2"
                aria-label="Remove option"
              >
                <TrashIcon size={16} />
              </button>
            </div>
            {points > 0 && program && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-3">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-lg font-semibold text-stone-900 tabular">{cpp.toFixed(2)}¢</span>
                  <span className="text-stone-500">per point vs. your {program.cpp}¢ valuation</span>
                  {v && <Badge tone={v.tone}>{v.label}</Badge>}
                  {i === best && results.length > 1 && <Badge tone="dark">Best option</Badge>}
                </div>
                <ActionForm action={logAction} className="flex items-center">
                  <input type="hidden" name="program_id" value={o.program} />
                  <input type="hidden" name="points" value={points} />
                  <input type="hidden" name="fees" value={Number(o.fees) || 0} />
                  <input type="hidden" name="cash_price" value={cashPrice} />
                  <input type="hidden" name="description" value={description || `${program.short} redemption`} />
                  <SubmitButton size="sm" variant="secondary" pendingText="Logging…">Log this redemption</SubmitButton>
                </ActionForm>
              </div>
            )}
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setOptions((os) => [...os, { program: "aeroplan", points: "", fees: "" }])}
        className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:text-brand-800"
      >
        <PlusIcon size={16} /> Compare another option
      </button>
      <p className="mt-4 text-xs text-stone-500">
        Cents per point = (cash price − taxes and fees) ÷ points × 100. Compare it with what you value the points at — if it&apos;s
        lower, paying cash and saving your points is usually better.
      </p>
    </div>
  );
}

export function TransferCalculator({ programs, transfers }: { programs: ProgramLite[]; transfers: Transfer[] }) {
  const sources = programs.filter((p) => transfers.some((t) => t.from === p.id));
  const [from, setFrom] = useState(sources[0]?.id ?? "");
  const partners = transfers.filter((t) => t.from === from);
  const defaultTo = (source: string) => {
    const list = transfers.filter((t) => t.from === source);
    return (list.find((t) => t.to === "aeroplan") ?? list[0])?.to ?? "";
  };
  const [to, setTo] = useState(defaultTo(from));
  const [amount, setAmount] = useState("50000");
  const [bonus, setBonus] = useState("0");

  const pick = partners.find((t) => t.to === to) ?? partners[0];
  const source = programs.find((p) => p.id === from);
  const dest = programs.find((p) => p.id === pick?.to);
  const amt = Number(amount) || 0;
  const bonusPct = Number(bonus) || 0;

  const result = useMemo(() => {
    if (!pick || !source || !dest) return null;
    const received = Math.floor(amt * pick.ratio * (1 + bonusPct / 100));
    const sourceValue = (amt * source.cpp) / 100;
    const destValue = (received * dest.cpp) / 100;
    const breakeven = (source.cpp / (pick.ratio * dest.cpp) - 1) * 100;
    return { received, sourceValue, destValue, breakeven };
  }, [pick, source, dest, amt, bonusPct]);

  const ranking = partners
    .map((t) => {
      const d = programs.find((p) => p.id === t.to);
      const received = Math.floor(amt * t.ratio * (1 + bonusPct / 100));
      return { t, d, received, value: d ? (received * d.cpp) / 100 : 0 };
    })
    .sort((a, b) => b.value - a.value);

  return (
    <div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="label" htmlFor="tc-from">Transfer from</label>
          <select
            id="tc-from"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setTo(defaultTo(e.target.value));
            }}
            className="input"
          >
            {sources.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="tc-to">Transfer to</label>
          <select id="tc-to" value={pick?.to ?? ""} onChange={(e) => setTo(e.target.value)} className="input">
            {partners.map((t) => (
              <option key={t.to} value={t.to}>
                {programs.find((p) => p.id === t.to)?.name} ({t.label})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="tc-amount">Points to transfer</label>
          <input id="tc-amount" type="number" min={0} step={1000} value={amount} onChange={(e) => setAmount(e.target.value)} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="tc-bonus">Transfer bonus (%)</label>
          <input id="tc-bonus" type="number" min={0} max={200} value={bonus} onChange={(e) => setBonus(e.target.value)} className="input" />
        </div>
      </div>

      {result && source && dest && (
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-stone-50 p-4">
            <p className="text-xs text-stone-500">You&apos;ll receive</p>
            <p className="mt-1 text-xl font-semibold text-stone-900">{num(result.received)} {dest.short}</p>
            <p className="text-xs text-stone-500">worth {money(result.destValue)} at {dest.cpp}¢</p>
          </div>
          <div className="rounded-xl bg-stone-50 p-4">
            <p className="text-xs text-stone-500">Value if you keep them</p>
            <p className="mt-1 text-xl font-semibold text-stone-900">{money(result.sourceValue)}</p>
            <p className="text-xs text-stone-500">{num(amt)} {source.short} at {source.cpp}¢</p>
          </div>
          <div className={cx("rounded-xl p-4", result.destValue >= result.sourceValue ? "bg-emerald-50" : "bg-amber-50")}>
            <p className="text-xs text-stone-500">Break-even transfer bonus</p>
            <p className="mt-1 text-xl font-semibold text-stone-900">{result.breakeven <= 0 ? "None needed" : `${result.breakeven.toFixed(0)}%`}</p>
            <p className="text-xs text-stone-500">
              {result.destValue >= result.sourceValue
                ? `Gains ${money(result.destValue - result.sourceValue)} in value`
                : `Loses ${money(result.sourceValue - result.destValue)} in value`}
            </p>
          </div>
        </div>
      )}

      {ranking.length > 1 && (
        <div className="mt-5 overflow-x-auto rounded-xl border border-stone-200">
          <table className="w-full min-w-[460px] text-sm">
            <thead className="bg-stone-50">
              <tr>
                <th className="table-head">All partners for {num(amt)} {source?.short}</th>
                <th className="table-head">Ratio</th>
                <th className="table-head text-right">Received</th>
                <th className="table-head text-right">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {ranking.map(({ t, d, received, value }) => (
                <tr key={t.to} className={cx(t.to === pick?.to && "bg-brand-50/50")}>
                  <td className="table-cell font-medium text-stone-900">{d?.name}</td>
                  <td className="table-cell">{t.label}</td>
                  <td className="table-cell text-right tabular">{num(received)}</td>
                  <td className="table-cell text-right font-medium tabular">{money(value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 text-xs text-stone-500">
        Ratios as of November 2026. Banks run limited-time transfer bonuses (often 15–30%) — enter one above to see if it&apos;s worth it.
        Transfers are usually instant and can&apos;t be reversed.
      </p>
    </div>
  );
}
