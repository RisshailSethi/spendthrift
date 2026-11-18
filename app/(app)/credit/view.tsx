"use client";

import { useSearchParams } from "next/navigation";
import { useAppData } from "@/lib/use-app-data";
import { PageLoading } from "@/components/page-loading";
import Link from "next/link";
import { BarList, LineChart } from "@/components/charts";
import { SERIES_COLORS } from "@/lib/chart-colors";
import { ModalForm } from "@/components/forms";
import { GaugeIcon, TrashIcon } from "@/components/icons";
import { Badge, Card, CardHeader, EmptyState, PageHeader, Stat, cx } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getCreditScores, getInquiries, getPlayers, getUserCards } from "@/lib/data";
import { addYears, daysBetween, formatDate, todayISO } from "@/lib/dates";
import { money, number } from "@/lib/format";
import { deleteInquiry, deleteScore, logInquiry, logScore } from "./actions";

export default function CreditView() {
  const data = useAppData();
  const searchParams = Object.fromEntries(useSearchParams().entries()) as Record<string, string | undefined>;
  if (!data) return <PageLoading />;
  const user = requireUser();
  const today = todayISO();
  const players = getPlayers(user.id);
  const player = players.find((p) => p.id === Number(searchParams.player)) ?? players[0];
  const multi = players.length > 1;
  const scores = getCreditScores(user.id).filter((s) => !multi || s.player_id === player?.id);
  const inquiries = getInquiries(user.id).filter((i) => !multi || i.player_id === player?.id);
  const cards = getUserCards(user.id).filter((c) => !multi || c.player_id === player?.id);

  const latestEq = [...scores].reverse().find((s) => s.equifax !== null);
  const latestTu = [...scores].reverse().find((s) => s.transunion !== null);
  // One point per day per bureau on the chart (the latest entry wins).
  const perDay = (key: "equifax" | "transunion") => {
    const byDate = new Map<string, number>();
    scores.forEach((s) => s[key] !== null && byDate.set(s.date, s[key]!));
    return [...byDate.entries()].map(([x, y]) => ({ x, y }));
  };
  const within = (d: string, days: number) => daysBetween(d, today) <= days && daysBetween(d, today) >= 0;
  const inq12 = inquiries.filter((i) => within(i.date, 365));
  const inq24 = inquiries.filter((i) => within(i.date, 730));
  const opened = (days: number) => cards.filter((c) => c.approved_date && within(c.approved_date, days)).length;

  const open = cards.filter((c) => c.status === "active");
  const byIssuer = new Map<string, number>();
  open.forEach((c) => c.credit_limit && byIssuer.set(c.issuer_name, (byIssuer.get(c.issuer_name) ?? 0) + c.credit_limit));
  const limitRows = [...byIssuer.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  const totalLimit = limitRows.reduce((s, r) => s + r.value, 0);
  const denials = cards.filter((c) => c.status === "denied");

  const playerSelect = multi ? (
    <div>
      <label className="label">Person</label>
      <select name="player_id" defaultValue={player?.id} className="input">
        {players.map((p) => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>
    </div>
  ) : null;

  return (
    <>
      <PageHeader
        title="Credit health"
        description="Equifax and TransUnion scores, hard inquiries and credit limits — so you know how fast you can churn."
        actions={
          <>
            <ModalForm label="Log inquiry" title="Log a hard inquiry" action={logInquiry} variant="secondary" submitLabel="Save inquiry">
              <div>
                <label className="label" htmlFor="inq-lender">Lender</label>
                <input id="inq-lender" name="lender" required placeholder="e.g. TD, Honda Financial" className="input" />
              </div>
              <div>
                <label className="label" htmlFor="inq-reason">Reason</label>
                <input id="inq-reason" name="reason" placeholder="e.g. Car loan" className="input" />
              </div>
              <div>
                <label className="label" htmlFor="inq-date">Date</label>
                <input id="inq-date" name="date" type="date" defaultValue={today} className="input" />
              </div>
              <fieldset>
                <legend className="label">Bureau pulled</legend>
                <div className="flex gap-4 text-sm text-stone-700">
                  <label className="inline-flex items-center gap-2">
                    <input type="checkbox" name="equifax" defaultChecked className="h-4 w-4 accent-brand-600" /> Equifax
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input type="checkbox" name="transunion" className="h-4 w-4 accent-brand-600" /> TransUnion
                  </label>
                </div>
              </fieldset>
              {playerSelect}
            </ModalForm>
            <ModalForm label="Log scores" title="Log your credit scores" action={logScore} submitLabel="Save scores">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="sc-eq">Equifax</label>
                  <input id="sc-eq" name="equifax" type="number" min={300} max={900} placeholder="e.g. 780" className="input" />
                </div>
                <div>
                  <label className="label" htmlFor="sc-tu">TransUnion</label>
                  <input id="sc-tu" name="transunion" type="number" min={300} max={900} placeholder="e.g. 765" className="input" />
                </div>
                <div>
                  <label className="label" htmlFor="sc-date">Date</label>
                  <input id="sc-date" name="date" type="date" defaultValue={today} className="input" />
                </div>
                <div>
                  <label className="label" htmlFor="sc-source">Source</label>
                  <input id="sc-source" name="source" placeholder="e.g. Borrowell" className="input" />
                </div>
              </div>
              {playerSelect}
            </ModalForm>
          </>
        }
      />

      {multi && (
        <div className="mb-5 flex gap-1 text-sm">
          {players.map((p) => (
            <Link
              key={p.id}
              href={`/credit?player=${p.id}`}
              className={cx("rounded-full px-3 py-1", p.id === player?.id ? "bg-ink text-white" : "text-stone-600 hover:bg-stone-200/60")}
            >
              {p.name}
            </Link>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Equifax" value={latestEq?.equifax ?? "—"} sub={latestEq ? `Logged ${formatDate(latestEq.date)}` : "No score logged"} />
        <Stat label="TransUnion" value={latestTu?.transunion ?? "—"} sub={latestTu ? `Logged ${formatDate(latestTu.date)}` : "No score logged"} />
        <Stat
          label="Hard inquiries, 12 months"
          value={number(inq12.length)}
          sub={`EQ ${inq12.filter((i) => i.equifax).length} · TU ${inq12.filter((i) => i.transunion).length} · ${inq24.length} in 24 months`}
        />
        <Stat label="New cards" value={`${opened(90)} / ${opened(365)}`} sub={`Last 90 days / 12 months · ${opened(730)} in 24 months`} />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Score history" description="Log your scores monthly (free from Borrowell, Credit Karma or your bank's app)." />
          <div className="p-5">
            {scores.length < 2 ? (
              <EmptyState
                icon={<GaugeIcon size={22} />}
                title={scores.length ? "Log one more score to see a trend" : "No scores yet"}
                description="Each point you log adds to the chart."
                className="py-8"
              />
            ) : (
              <LineChart
                ariaLabel="Equifax and TransUnion scores over time"
                series={[
                  { key: "eq", label: "Equifax", color: SERIES_COLORS[0], points: perDay("equifax") },
                  { key: "tu", label: "TransUnion", color: SERIES_COLORS[1], points: perDay("transunion") },
                ]}
              />
            )}
            {scores.length > 0 && (
              <details className="mt-4 text-sm">
                <summary className="cursor-pointer font-medium text-stone-600 hover:text-stone-900">All logged scores ({scores.length})</summary>
                <table className="mt-3 w-full">
                  <thead>
                    <tr className="border-b border-stone-200">
                      <th className="table-head px-0">Date</th>
                      <th className="table-head">Equifax</th>
                      <th className="table-head">TransUnion</th>
                      <th className="table-head">Source</th>
                      <th className="table-head" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {[...scores].reverse().map((s) => (
                      <tr key={s.id}>
                        <td className="py-2 text-stone-700">{formatDate(s.date)}</td>
                        <td className="table-cell tabular">{s.equifax ?? "—"}</td>
                        <td className="table-cell tabular">{s.transunion ?? "—"}</td>
                        <td className="table-cell">{s.source ?? "—"}</td>
                        <td className="table-cell text-right">
                          <form action={deleteScore}>
                            <input type="hidden" name="id" value={s.id} />
                            <button className="rounded p-1 text-stone-400 hover:text-red-600" aria-label="Delete score">
                              <TrashIcon size={14} />
                            </button>
                          </form>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Credit limit by bank" description={totalLimit ? `${money(totalLimit)} across open cards` : "Add limits to your open cards"} />
          <div className="p-5">
            {limitRows.length ? (
              <BarList rows={limitRows} format="currency" />
            ) : (
              <p className="text-sm text-stone-500">No credit limits entered yet. Add them on each card&apos;s page.</p>
            )}
            <p className="mt-4 text-xs leading-5 text-stone-500">
              Some banks cap how much total credit they&apos;ll extend. If you&apos;re declined, offering to move limit from an existing
              card can help.
            </p>
          </div>
        </Card>
      </div>

      <Card className="mt-5 overflow-hidden">
        <CardHeader title="Hard inquiries" description="Inquiries stay on your report for about three years; their effect on your score fades much sooner." />
        <div className="mt-4 overflow-x-auto">
          {inquiries.length === 0 ? (
            <p className="px-5 pb-6 text-sm text-stone-500">No inquiries logged. Card applications you add are logged here automatically.</p>
          ) : (
            <table className="w-full min-w-[640px]">
              <thead className="border-y border-stone-200 bg-stone-50">
                <tr>
                  <th className="table-head">Date</th>
                  <th className="table-head">Lender</th>
                  <th className="table-head">Bureau</th>
                  <th className="table-head">Drops off</th>
                  <th className="table-head" />
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {inquiries.map((i) => {
                  const age = daysBetween(i.date, today);
                  return (
                    <tr key={i.id}>
                      <td className="table-cell whitespace-nowrap">{formatDate(i.date)}</td>
                      <td className="table-cell">
                        <p className="font-medium text-stone-900">{i.lender}</p>
                        {i.reason && <p className="text-xs text-stone-500">{i.reason}</p>}
                      </td>
                      <td className="table-cell">
                        <div className="flex gap-1">
                          {i.equifax && <Badge tone="blue">Equifax</Badge>}
                          {i.transunion && <Badge tone="violet">TransUnion</Badge>}
                          {!i.equifax && !i.transunion && <span className="text-stone-400">Unknown</span>}
                        </div>
                      </td>
                      <td className="table-cell whitespace-nowrap">
                        {formatDate(addYears(i.date, 3))}
                        {age <= 365 && <Badge tone="amber" className="ml-2">Recent</Badge>}
                      </td>
                      <td className="table-cell text-right">
                        <form action={deleteInquiry}>
                          <input type="hidden" name="id" value={i.id} />
                          <button className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600" aria-label="Delete inquiry">
                            <TrashIcon size={14} />
                          </button>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {denials.length > 0 && (
        <Card className="mt-5">
          <CardHeader title="Denials" description="Applications that were declined." />
          <ul className="divide-y divide-stone-100 p-5 pt-3">
            {denials.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <Link href={`/cards/view?id=${d.id}`} className="font-medium text-stone-900 hover:text-brand-700">
                  {d.name}
                </Link>
                <span className="text-stone-500">
                  {formatDate(d.applied_date)}
                  {d.denial_reason ? ` · ${d.denial_reason}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
