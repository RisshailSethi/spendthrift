"use client";

import { useAppData } from "@/lib/use-app-data";
import { PageLoading } from "@/components/page-loading";
import { RedemptionCalculator, TransferCalculator } from "@/components/calculators";
import { ModalForm } from "@/components/forms";
import { TrashIcon } from "@/components/icons";
import { Badge, Card, CardHeader, PageHeader, Stat } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getPlayers, getPrograms, getRedemptions, getTransferPartners, getValuations } from "@/lib/data";
import { formatDate, todayISO } from "@/lib/dates";
import { money, number } from "@/lib/format";
import { deleteRedemption, logRedemption } from "./actions";

export default function ToolsView() {
  const data = useAppData();
  if (!data) return <PageLoading />;
  const user = requireUser();
  const vals = getValuations(user.id);
  const programs = getPrograms().map((p) => ({ id: p.id, name: p.name, short: p.short_name, cpp: vals.get(p.id) ?? p.cpp, kind: p.kind }));
  const programMap = new Map(programs.map((p) => [p.id, p]));
  const transfers = getTransferPartners().map((t) => ({ from: t.from_program, to: t.to_program, ratio: t.ratio, label: t.ratio_label, notes: t.notes }));
  const redemptions = getRedemptions(user.id);
  const players = getPlayers(user.id);

  const rows = redemptions.map((r) => {
    const cpp = r.points > 0 ? ((r.cash_price - r.fees) / r.points) * 100 : 0;
    const baseline = programMap.get(r.program_id)?.cpp ?? 1;
    return { r, cpp, value: r.cash_price - r.fees, baseline };
  });
  const totalValue = rows.reduce((s, x) => s + x.value, 0);
  const totalPoints = rows.reduce((s, x) => s + x.r.points, 0);
  const avgCpp = totalPoints ? (totalValue / totalPoints) * 100 : 0;

  return (
    <>
      <PageHeader title="Calculators" description="Check whether a redemption is a good deal, test point transfers, and keep a log of what you've booked." />

      <Card>
        <CardHeader title="Redemption calculator" description="Compare award options against the cash price to find the best use of your points." />
        <div className="p-5">
          <RedemptionCalculator programs={programs} logAction={logRedemption} />
        </div>
      </Card>

      <Card className="mt-5">
        <CardHeader title="Transfer calculator" description="See what Amex, RBC Avion or Marriott points become with each partner." />
        <div className="p-5">
          <TransferCalculator programs={programs} transfers={transfers} />
        </div>
      </Card>

      <div className="mb-3 mt-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-stone-900">Redemption log</h2>
          <p className="text-sm text-stone-500">Every booking you&apos;ve made with points, and the value you got.</p>
        </div>
        <ModalForm label="Log a redemption" title="Log a redemption" action={logRedemption} variant="secondary" submitLabel="Add to log">
          <div>
            <label className="label" htmlFor="lr-desc">Description</label>
            <input id="lr-desc" name="description" required placeholder="e.g. Toronto to Tokyo, business class" className="input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="lr-program">Program</label>
              <select id="lr-program" name="program_id" className="input">
                {programs
                  .filter((p) => p.kind !== "cashback")
                  .map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="lr-date">Date</label>
              <input id="lr-date" name="date" type="date" defaultValue={todayISO()} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="lr-points">Points used</label>
              <input id="lr-points" name="points" type="number" min={1} required className="input" />
            </div>
            <div>
              <label className="label" htmlFor="lr-fees">Taxes & fees ($)</label>
              <input id="lr-fees" name="fees" type="number" min={0} step="any" defaultValue={0} className="input" />
            </div>
            <div className="col-span-2">
              <label className="label" htmlFor="lr-cash">Cash price you would have paid ($)</label>
              <input id="lr-cash" name="cash_price" type="number" min={0} step="any" required className="input" />
            </div>
          </div>
          {players.length > 1 && (
            <div>
              <label className="label" htmlFor="lr-player">Whose points?</label>
              <select id="lr-player" name="player_id" className="input">
                {players.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="label" htmlFor="lr-notes">Notes</label>
            <input id="lr-notes" name="notes" className="input" />
          </div>
        </ModalForm>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Value from redemptions" value={money(totalValue)} sub={`${number(rows.length)} logged`} />
        <Stat label="Points redeemed" value={number(totalPoints)} />
        <Stat className="col-span-2 lg:col-span-1" label="Average value" value={avgCpp ? `${avgCpp.toFixed(2)}¢` : "—"} sub="per point, after taxes and fees" />
      </div>

      <Card className="mt-4 overflow-hidden">
        {rows.length === 0 ? (
          <p className="p-6 text-center text-sm text-stone-500">No redemptions yet. Use the calculator above, then log the one you book.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px]">
              <thead className="border-b border-stone-200 bg-stone-50">
                <tr>
                  <th className="table-head">Date</th>
                  <th className="table-head">Redemption</th>
                  <th className="table-head text-right">Points</th>
                  <th className="table-head text-right">Fees</th>
                  <th className="table-head text-right">Cash price</th>
                  <th className="table-head text-right">Value</th>
                  <th className="table-head" />
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {rows.map(({ r, cpp, baseline }) => (
                  <tr key={r.id}>
                    <td className="table-cell whitespace-nowrap">{formatDate(r.date)}</td>
                    <td className="table-cell">
                      <p className="font-medium text-stone-900">{r.description}</p>
                      <p className="text-xs text-stone-500">{programMap.get(r.program_id)?.name}</p>
                    </td>
                    <td className="table-cell text-right tabular">{number(r.points)}</td>
                    <td className="table-cell text-right tabular">{money(r.fees, { cents: true })}</td>
                    <td className="table-cell text-right tabular">{money(r.cash_price)}</td>
                    <td className="table-cell text-right">
                      <span className="font-semibold text-stone-900 tabular">{cpp.toFixed(2)}¢</span>
                      <Badge tone={cpp >= baseline ? "green" : "amber"} className="ml-2">
                        {cpp >= baseline ? "Above" : "Below"} {baseline}¢
                      </Badge>
                    </td>
                    <td className="table-cell text-right">
                      <form action={deleteRedemption}>
                        <input type="hidden" name="id" value={r.id} />
                        <button className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600" aria-label="Delete redemption">
                          <TrashIcon size={14} />
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
