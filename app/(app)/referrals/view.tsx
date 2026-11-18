"use client";

import { useAppData } from "@/lib/use-app-data";
import { PageLoading } from "@/components/page-loading";
import { ModalForm } from "@/components/forms";
import { GiftIcon, TrashIcon } from "@/components/icons";
import { Card, CardHeader, EmptyState, PageHeader, Stat } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { pointsValue } from "@/lib/calc";
import { getPlayers, getPrograms, getReferrals, getUserCards, getValuations } from "@/lib/data";
import { formatDate, todayISO } from "@/lib/dates";
import { money, number, programAmount } from "@/lib/format";
import { deleteReferral, logReferral } from "./actions";

export default function ReferralsView() {
  const data = useAppData();
  if (!data) return <PageLoading />;
  const user = requireUser();
  const today = todayISO();
  const year = today.slice(0, 4);
  const referrals = getReferrals(user.id);
  const cards = getUserCards(user.id).filter((c) => c.status === "active" || c.status === "closed");
  const programs = getPrograms();
  const programMap = new Map(programs.map((p) => [p.id, p]));
  const vals = getValuations(user.id);
  const players = getPlayers(user.id);

  const value = (r: (typeof referrals)[number]) => pointsValue(r.points, r.program_id, vals);
  const thisYear = referrals.filter((r) => r.date.startsWith(year));
  const byCard = new Map<string, { count: number; points: number; value: number; program: string | null }>();
  thisYear.forEach((r) => {
    const cur = byCard.get(r.card_name) ?? { count: 0, points: 0, value: 0, program: r.program_id };
    byCard.set(r.card_name, { count: cur.count + 1, points: cur.points + r.points, value: cur.value + value(r), program: cur.program });
  });

  return (
    <>
      <PageHeader
        title="Referrals"
        description="Points earned by referring friends and family. Many cards cap referral earnings each calendar year."
        actions={
          <ModalForm label="Log a referral" title="Log a referral" action={logReferral} submitLabel="Save referral">
            <div>
              <label className="label" htmlFor="rf-card">Card you referred them to</label>
              <select id="rf-card" name="user_card_id" className="input">
                <option value="">Other (type below)</option>
                {cards.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="rf-name">Card name (if not listed)</label>
              <input id="rf-name" name="card_name" className="input" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="rf-who">Who you referred</label>
                <input id="rf-who" name="referred_name" placeholder="e.g. Sam" className="input" />
              </div>
              <div>
                <label className="label" htmlFor="rf-date">Date</label>
                <input id="rf-date" name="date" type="date" defaultValue={today} className="input" />
              </div>
              <div>
                <label className="label" htmlFor="rf-points">Points earned</label>
                <input id="rf-points" name="points" type="number" min={0} required className="input" />
              </div>
              <div>
                <label className="label" htmlFor="rf-program">Program</label>
                <select id="rf-program" name="program_id" className="input">
                  <option value="">Same as the card</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>
            </div>
            {players.length > 1 && (
              <div>
                <label className="label" htmlFor="rf-player">Who earned it?</label>
                <select id="rf-player" name="player_id" className="input">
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
        <Stat label={`Referrals in ${year}`} value={number(thisYear.length)} sub={`${money(thisYear.reduce((s, r) => s + value(r), 0))} in value`} />
        <Stat label="All-time value" value={money(referrals.reduce((s, r) => s + value(r), 0))} sub={`${number(referrals.length)} referrals`} />
        <Stat className="col-span-2 lg:col-span-1" label="Cards referred this year" value={number(byCard.size)} />
      </div>

      {byCard.size > 0 && (
        <Card className="mt-5">
          <CardHeader title={`This year by card`} description="Check each card's annual referral cap in its terms." />
          <ul className="divide-y divide-stone-100 p-5 pt-3">
            {[...byCard.entries()].map(([name, s]) => (
              <li key={name} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span className="font-medium text-stone-900">{name}</span>
                <span className="text-stone-600">
                  {s.count} {s.count === 1 ? "referral" : "referrals"} · {programAmount(s.points, s.program ? programMap.get(s.program) : undefined)} ·{" "}
                  {money(s.value)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="mt-5 overflow-hidden">
        {referrals.length === 0 ? (
          <EmptyState
            icon={<GiftIcon size={22} />}
            title="No referrals yet"
            description="Most Amex cards and several bank cards pay you points when someone you refer is approved."
            className="m-5"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px]">
              <thead className="border-b border-stone-200 bg-stone-50">
                <tr>
                  <th className="table-head">Date</th>
                  <th className="table-head">Card</th>
                  <th className="table-head">Referred</th>
                  <th className="table-head text-right">Points</th>
                  <th className="table-head text-right">Value</th>
                  <th className="table-head" />
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {referrals.map((r) => (
                  <tr key={r.id}>
                    <td className="table-cell whitespace-nowrap">{formatDate(r.date)}</td>
                    <td className="table-cell font-medium text-stone-900">{r.card_name}</td>
                    <td className="table-cell">{r.referred_name ?? "—"}</td>
                    <td className="table-cell text-right tabular">{number(r.points)}</td>
                    <td className="table-cell text-right tabular">{money(value(r))}</td>
                    <td className="table-cell text-right">
                      <form action={deleteReferral}>
                        <input type="hidden" name="id" value={r.id} />
                        <button className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600" aria-label="Delete referral">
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
