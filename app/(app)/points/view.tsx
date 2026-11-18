"use client";

import { useAppData } from "@/lib/use-app-data";
import { PageLoading } from "@/components/page-loading";
import { LineChart } from "@/components/charts";
import { SERIES_COLORS } from "@/lib/chart-colors";
import { ActionForm, ConfirmSubmit, ModalForm, SubmitButton } from "@/components/forms";
import { CoinsIcon, TrashIcon } from "@/components/icons";
import { Badge, Card, CardHeader, EmptyState, PageHeader, Stat } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { pointsValue } from "@/lib/calc";
import {
  getLatestBalances,
  getPlayers,
  getPointBalanceHistory,
  getPrograms,
  getTransferPartners,
  getValuationOverrides,
  getValuations,
} from "@/lib/data";
import { formatDate, todayISO } from "@/lib/dates";
import { money, number } from "@/lib/format";
import type { Program } from "@/lib/types";
import { removeProgram, resetValuations, saveBalance, saveValuations } from "./actions";

const KIND_LABEL: Record<string, string> = {
  bank: "Bank points",
  airline: "Airline",
  hotel: "Hotel",
  cashback: "Cash back",
  retail: "Retail",
};

export default function PointsView() {
  const data = useAppData();
  if (!data) return <PageLoading />;
  const user = requireUser();
  const today = todayISO();
  const programs = getPrograms();
  const programMap = new Map(programs.map((p) => [p.id, p]));
  const vals = getValuations(user.id);
  const overrides = getValuationOverrides(user.id);
  const players = getPlayers(user.id);
  const balances = getLatestBalances(user.id).filter((b) => programMap.get(b.program_id)?.kind !== "cashback");
  const history = getPointBalanceHistory(user.id);
  const transfers = getTransferPartners();

  const total = balances.reduce((s, b) => s + pointsValue(b.balance, b.program_id, vals), 0);
  const transferable = balances.filter((b) => programMap.get(b.program_id)?.transferable && b.balance > 0);
  const transferableValue = transferable.reduce((s, b) => s + pointsValue(b.balance, b.program_id, vals), 0);

  // Portfolio value at each date a balance was recorded (using today's valuations).
  const dates = [...new Set(history.map((h) => h.as_of))].sort();
  const valueSeries = dates.map((d) => {
    const latest = new Map<string, number>();
    history.filter((h) => h.as_of <= d).forEach((h) => latest.set(`${h.player_id}:${h.program_id}`, h.balance));
    let sum = 0;
    latest.forEach((bal, key) => (sum += pointsValue(bal, key.split(":")[1], vals)));
    return { x: d, y: Math.round(sum) };
  });

  const programOptions = programs.filter((p) => p.kind !== "cashback");
  const playerName = (pid: number | null) => players.find((p) => p.id === pid)?.name;

  return (
    <>
      <PageHeader
        title="Points"
        description="Your balances in every program, valued in dollars, plus what your transferable points could become."
        actions={
          <ModalForm label="Update a balance" title="Update a points balance" action={saveBalance} submitLabel="Save balance">
            <div>
              <label className="label" htmlFor="pb-program">Program</label>
              <select id="pb-program" name="program_id" required className="input">
                {programOptions.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="pb-balance">Balance</label>
                <input id="pb-balance" name="balance" type="number" min={0} required className="input" />
              </div>
              <div>
                <label className="label" htmlFor="pb-date">As of</label>
                <input id="pb-date" name="as_of" type="date" defaultValue={today} className="input" />
              </div>
            </div>
            {players.length > 1 && (
              <div>
                <label className="label" htmlFor="pb-player">Whose points?</label>
                <select id="pb-player" name="player_id" className="input">
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>
            )}
          </ModalForm>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Portfolio value" value={money(total)} sub={`${number(balances.length)} ${balances.length === 1 ? "balance" : "balances"} at your valuations`} />
        <Stat label="Transferable points" value={money(transferableValue)} sub="Amex, RBC Avion and Marriott" />
        <Stat className="col-span-2 lg:col-span-1" label="Programs tracked" value={number(new Set(balances.map((b) => b.program_id)).size)} sub="Update monthly to see the trend" />
      </div>

      {valueSeries.length > 1 && (
        <Card className="mt-5">
          <CardHeader title="Portfolio value over time" description="Every balance you've logged, valued at today's cents per point." />
          <div className="p-5">
            <LineChart
              series={[{ key: "value", label: "Portfolio value", color: SERIES_COLORS[0], points: valueSeries }]}
              area
              minY={0}
              format="currency"
              ariaLabel="Points portfolio value over time"
            />
          </div>
        </Card>
      )}

      <h2 className="mb-3 mt-8 text-lg font-semibold text-stone-900">Balances</h2>
      {balances.length === 0 ? (
        <EmptyState
          icon={<CoinsIcon size={22} />}
          title="No balances yet"
          description="Log your Aeroplan, Membership Rewards, Avion, Scene+ and other balances to see what your points are worth."
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {balances
            .sort((a, b) => pointsValue(b.balance, b.program_id, vals) - pointsValue(a.balance, a.program_id, vals))
            .map((b) => {
              const program = programMap.get(b.program_id);
              return (
                <Card key={`${b.player_id}-${b.program_id}`} className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-stone-900">{program?.name}</p>
                      <p className="text-xs text-stone-500">
                        {KIND_LABEL[program?.kind ?? ""]} · {vals.get(b.program_id)}¢/pt
                        {players.length > 1 && playerName(b.player_id) ? ` · ${playerName(b.player_id)}` : ""}
                      </p>
                    </div>
                    {program?.transferable && <Badge tone="blue">Transferable</Badge>}
                  </div>
                  <p className="mt-3 text-2xl font-semibold tracking-tight text-stone-900">{number(b.balance)}</p>
                  <p className="text-sm text-stone-500">
                    ≈ {money(pointsValue(b.balance, b.program_id, vals))} · updated {formatDate(b.as_of)}
                  </p>
                  <div className="mt-4 flex items-end gap-2 border-t border-stone-100 pt-4">
                    <ActionForm action={saveBalance} resetOnSuccess className="flex flex-1 gap-2">
                      <input type="hidden" name="program_id" value={b.program_id} />
                      {b.player_id && <input type="hidden" name="player_id" value={b.player_id} />}
                      <input name="balance" type="number" min={0} required placeholder="New balance" aria-label={`New ${program?.name} balance`} className="input h-8 py-1" />
                      <SubmitButton size="sm" variant="secondary" pendingText="…">Update</SubmitButton>
                    </ActionForm>
                    <form action={removeProgram}>
                      <input type="hidden" name="program_id" value={b.program_id} />
                      {b.player_id && <input type="hidden" name="player_id" value={b.player_id} />}
                      <ConfirmSubmit message={`Remove all ${program?.name} balance history?`} className="rounded-lg p-2 text-stone-400 hover:bg-red-50 hover:text-red-600">
                        <TrashIcon size={14} />
                      </ConfirmSubmit>
                    </form>
                  </div>
                </Card>
              );
            })}
        </div>
      )}

      <Card className="mt-8">
        <CardHeader
          title="What your transferable points could become"
          description="Moving bank points to an airline or hotel can raise their value — or lower it. Transfers usually can't be undone."
        />
        <div className="space-y-4 p-5">
          {transferable.length === 0 ? (
            <p className="text-sm text-stone-500">
              Add a balance in Amex Membership Rewards, MR Select, RBC Avion or Marriott Bonvoy to see transfer options.
            </p>
          ) : (
            transferable.map((b) => {
              const source = programMap.get(b.program_id) as Program;
              const keep = pointsValue(b.balance, b.program_id, vals);
              const options = transfers
                .filter((t) => t.from_program === b.program_id)
                .map((t) => {
                  const received = Math.floor(b.balance * t.ratio);
                  return { t, received, value: pointsValue(received, t.to_program, vals) };
                })
                .sort((a, z) => z.value - a.value);
              return (
                <div key={`${b.player_id}-${b.program_id}`} className="rounded-xl border border-stone-200">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 px-4 py-3">
                    <p className="text-sm font-medium text-stone-900">
                      {number(b.balance)} {source.short_name}
                      {players.length > 1 && playerName(b.player_id) ? ` (${playerName(b.player_id)})` : ""}
                    </p>
                    <p className="text-xs text-stone-500">Worth {money(keep)} as-is</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[520px] text-sm">
                      <thead>
                        <tr>
                          <th className="table-head">Partner</th>
                          <th className="table-head">Ratio</th>
                          <th className="table-head text-right">You'd get</th>
                          <th className="table-head text-right">Worth</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {options.map(({ t, received, value }, i) => (
                          <tr key={t.to_program}>
                            <td className="table-cell">
                              <span className="font-medium text-stone-900">{programMap.get(t.to_program)?.name}</span>
                              {i === 0 && value > keep && <Badge tone="green" className="ml-2">Best value</Badge>}
                              {t.notes && <p className="text-xs text-stone-500">{t.notes}</p>}
                            </td>
                            <td className="table-cell">{t.ratio_label}</td>
                            <td className="table-cell text-right tabular">{number(received)}</td>
                            <td className={`table-cell text-right font-medium tabular ${value >= keep ? "text-stone-900" : "text-stone-400"}`}>{money(value)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>

      <Card className="mt-8">
        <CardHeader
          title="Point valuations"
          description="Cents per point used everywhere in SpendThrift. Defaults follow Prince of Travel's Q2 2026 valuations — set your own if you redeem differently."
          action={
            overrides.size > 0 ? (
              <form action={resetValuations}>
                <button className="text-sm font-medium text-stone-500 hover:text-stone-800">Reset to defaults</button>
              </form>
            ) : null
          }
        />
        <ActionForm action={saveValuations} className="p-5">
          <div className="grid grid-cols-1 gap-x-8 gap-y-1 md:grid-cols-2">
            {programs.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-4 border-b border-stone-100 py-2">
                <div className="min-w-0">
                  <label htmlFor={`cpp_${p.id}`} className="block truncate text-sm font-medium text-stone-800">
                    {p.name}
                  </label>
                  <p className="text-xs text-stone-500">
                    {KIND_LABEL[p.kind]} · default {p.cpp}¢{overrides.has(p.id) ? " · customised" : ""}
                  </p>
                </div>
                <div className="relative w-24 shrink-0">
                  <input
                    id={`cpp_${p.id}`}
                    name={`cpp_${p.id}`}
                    type="number"
                    step="0.01"
                    min={0}
                    defaultValue={vals.get(p.id)}
                    className="input pr-6 text-right"
                  />
                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-stone-400">¢</span>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-5 flex justify-end">
            <SubmitButton>Save valuations</SubmitButton>
          </div>
        </ActionForm>
      </Card>
    </>
  );
}
