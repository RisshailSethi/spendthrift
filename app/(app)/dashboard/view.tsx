"use client";

import { useSearchParams } from "next/navigation";
import { useAppData } from "@/lib/use-app-data";
import { PageLoading } from "@/components/page-loading";
import Link from "next/link";
import { BonusBadge, BonusProgress } from "@/components/bonus-progress";
import { CardArt } from "@/components/card-art";
import {
  AlertIcon,
  ArrowRightIcon,
  BookIcon,
  CalendarIcon,
  CardIcon,
  CheckIcon,
  ClockIcon,
  CompassIcon,
  InfoIcon,
  PlusIcon,
  SparkIcon,
} from "@/components/icons";
import { ButtonLink, Card, CardHeader, EmptyState, Stat, cx } from "@/components/ui";
import { buildAlerts, type AlertTone } from "@/lib/alerts";
import { icsHref } from "@/lib/ics";
import { requireUser } from "@/lib/auth";
import { bestCardsByCategory, catalogFirstYearValue, eligibilityFor, householdIncome, pointsValue } from "@/lib/calc";
import { buildCardView, loadViewContext } from "@/lib/cards";
import { getBankBonuses, getCreditScores, getInquiries, getLatestBalances } from "@/lib/data";
import { daysBetween, formatDate, relativeDays } from "@/lib/dates";
import { money, number, percent, programAmount } from "@/lib/format";

const TONE_STYLE: Record<AlertTone, { icon: typeof AlertIcon; ring: string; iconClass: string }> = {
  red: { icon: AlertIcon, ring: "border-l-red-500", iconClass: "text-red-600" },
  amber: { icon: ClockIcon, ring: "border-l-amber-500", iconClass: "text-amber-600" },
  green: { icon: CheckIcon, ring: "border-l-emerald-500", iconClass: "text-emerald-600" },
  blue: { icon: InfoIcon, ring: "border-l-sky-500", iconClass: "text-sky-600" },
};

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

export default function DashboardView() {
  const data = useAppData();
  const searchParams = Object.fromEntries(useSearchParams().entries()) as Record<string, string | undefined>;
  if (!data) return <PageLoading />;
  const user = requireUser();
  const ctx = loadViewContext(user.id);
  const views = ctx.allCards.map((c) => buildCardView(c, ctx));
  const bankBonuses = getBankBonuses(user.id);
  const alerts = buildAlerts(views, bankBonuses, ctx.today);
  const balances = getLatestBalances(user.id);
  const scores = getCreditScores(user.id);
  const inquiries = getInquiries(user.id);

  const open = views.filter((v) => v.card.status === "active");
  const inProgress = views.filter((v) => v.card.status === "active" && v.bonus.hasBonus && !v.bonus.complete);
  const earned = views.reduce((s, v) => s + v.value.earned, 0);
  const bankEarned = bankBonuses.filter((b) => b.bonus_received_date).reduce((s, b) => s + b.bonus_amount, 0);
  const pendingValue = inProgress.reduce((s, v) => s + v.value.pending, 0);
  const pointsTotal = balances.reduce((s, b) => s + pointsValue(b.balance, b.program_id, ctx.vals), 0);
  const fees90 = open.filter((v) => v.fee && v.fee.days <= 90).reduce((s, v) => s + (v.fee?.amount ?? 0), 0);
  const upcomingFees = open
    .filter((v) => v.fee && v.fee.days <= 365)
    .sort((a, b) => (a.fee!.days ?? 0) - (b.fee!.days ?? 0))
    .slice(0, 5);

  const picks = bestCardsByCategory(ctx.allCards, ctx.catalog, ctx.vals).filter((p) => p.key !== "foreign" || p.pct > 0);
  const priority = inProgress
    .filter((v) => v.card.status === "active" && v.bonus.active && (v.bonus.active.daysLeft ?? 0) >= 0)
    .sort((a, b) => (a.bonus.active!.daysLeft ?? 999) - (b.bonus.active!.daysLeft ?? 999))[0];

  const player = ctx.players[0] ?? null;
  const household = householdIncome(ctx.players);
  const playerCards = ctx.allCards.filter((c) => c.player_id === player?.id);
  const ideas = [...ctx.catalog.values()]
    .filter((c) => c.kind === "personal" && c.bonus_points > 0)
    .map((c) => ({
      card: c,
      value: catalogFirstYearValue(c, ctx.vals),
      elig: eligibilityFor(c, ctx.issuers.get(c.issuer_id), playerCards, ctx.catalog, player, household, ctx.today),
    }))
    .filter(
      (x) =>
        x.elig.state === "eligible" &&
        !x.elig.cautions.some((c) => c.startsWith("Needs")) &&
        !ctx.allCards.some((u) => u.catalog_slug === x.card.slug && u.status === "planned")
    )
    .sort((a, b) => b.value - a.value)
    .slice(0, 3);

  const latestScore = [...scores].reverse().find((s) => s.player_id === player?.id);
  const inquiries12 = inquiries.filter(
    (i) => (ctx.players.length < 2 || i.player_id === player?.id) && daysBetween(i.date, ctx.today) <= 365
  ).length;
  const isNew = ctx.allCards.length === 0;

  return (
    <>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-stone-500">{formatDate(ctx.today)}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 sm:text-[28px]">
            {greeting()}, {user.name.split(" ")[0]}
          </h1>
        </div>
        <div className="flex gap-2">
          <ButtonLink href="/explore" variant="secondary">
            <CompassIcon size={16} /> Explore cards
          </ButtonLink>
          <ButtonLink href="/cards/new">
            <PlusIcon size={16} /> Add a card
          </ButtonLink>
        </div>
      </div>

      {(isNew || searchParams.welcome) && (
        <Card className="mb-6 overflow-hidden">
          <div className="hero-beams p-6 text-white sm:p-8">
            <p className="text-sm font-medium text-brand-300">Welcome to SpendThrift</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">Let&apos;s set up your churning tracker</h2>
            <ol className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                { href: "/cards/new", icon: CardIcon, title: "Add your current cards", body: "Bonus tiers, fees and deadlines fill in from the catalog." },
                { href: "/explore", icon: CompassIcon, title: "Find your next card", body: "See which bonuses you're eligible for under each bank's rules." },
                { href: "/how-to-churn", icon: BookIcon, title: "Learn the basics", body: "New to churning? The guide takes about ten minutes." },
              ].map((s) => (
                <li key={s.href}>
                  <Link href={s.href} className="block h-full rounded-xl border border-white/10 bg-white/5 p-4 transition hover:bg-white/10">
                    <s.icon size={18} className="text-brand-300" />
                    <p className="mt-2 font-medium">{s.title}</p>
                    <p className="mt-1 text-sm text-white/60">{s.body}</p>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Bonus value earned" value={money(earned + bankEarned)} sub={bankEarned ? `Includes ${money(bankEarned)} in bank bonuses` : "From welcome bonuses that posted"} />
        <Stat label="Bonuses in progress" value={money(pendingValue)} sub={`${number(inProgress.length)} ${inProgress.length === 1 ? "card" : "cards"} still earning`} />
        <Stat label="Points portfolio" value={money(pointsTotal)} sub={balances.length ? `${number(balances.length)} balances tracked` : <Link href="/points" className="text-brand-700 hover:underline">Add your balances</Link>} />
        <Stat label="Annual fees, next 90 days" value={money(fees90)} sub={`${number(open.length)} open ${open.length === 1 ? "card" : "cards"}`} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          <Card>
            <CardHeader title="Needs your attention" description="Deadlines, fees and bonuses to act on." />
            <div className="p-5 pt-4">
              {alerts.length === 0 ? (
                <div className="flex items-center gap-3 rounded-xl bg-stone-50 px-4 py-4 text-sm text-stone-600">
                  <CheckIcon size={18} className="text-brand-600" />
                  {isNew ? "Add a card and your deadlines will show up here." : "You're all caught up. Nothing needs action right now."}
                </div>
              ) : (
                <ul className="space-y-2">
                  {alerts.slice(0, 8).map((a) => {
                    const style = TONE_STYLE[a.tone];
                    return (
                      <li
                        key={a.key}
                        className={cx(
                          "group relative flex gap-3 rounded-xl border border-l-4 border-stone-200 bg-white px-4 py-3 transition hover:bg-stone-50",
                          style.ring
                        )}
                      >
                        <style.icon size={18} className={cx("mt-0.5 shrink-0", style.iconClass)} />
                        <div className="min-w-0 flex-1">
                          <Link href={a.href} className="block text-sm font-medium text-stone-900 after:absolute after:inset-0">
                            {a.title}
                          </Link>
                          <p className="mt-0.5 text-xs leading-5 text-stone-500">{a.detail}</p>
                          {a.calendar && (
                            <a
                              href={icsHref(a.calendar)}
                              download={`${a.calendar.uid}.ics`}
                              className="relative z-10 mt-1 inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
                            >
                              <CalendarIcon size={12} /> Add to calendar
                            </a>
                          )}
                        </div>
                        <ArrowRightIcon size={16} className="mt-0.5 shrink-0 text-stone-300 group-hover:text-stone-600" />
                      </li>
                    );
                  })}
                </ul>
              )}
              {alerts.length > 8 && <p className="mt-3 text-xs text-stone-500">+ {alerts.length - 8} more on your cards page.</p>}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Bonuses in progress"
              description="Spend progress toward each welcome bonus."
              action={
                <Link href="/cards" className="text-sm font-medium text-brand-700 hover:underline">
                  All cards
                </Link>
              }
            />
            <div className="space-y-4 p-5 pt-4">
              {inProgress.length === 0 ? (
                <EmptyState
                  title="No bonuses in progress"
                  description="When you add a new card, its welcome bonus and deadlines show up here."
                  action={<ButtonLink href="/cards/new" size="sm"><PlusIcon size={14} /> Add a card</ButtonLink>}
                />
              ) : (
                inProgress.map((v) => (
                  <div key={v.card.id} className="rounded-xl border border-stone-200 p-4">
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <CardArt from={v.art[0]} to={v.art[1]} network={v.card.network} size="xs" />
                        <div className="min-w-0">
                          <Link href={`/cards/view?id=${v.card.id}`} className="block truncate text-sm font-semibold text-stone-900 hover:text-brand-700">
                            {v.card.name}
                          </Link>
                          <p className="text-xs text-stone-500">
                            {programAmount(v.bonus.pendingPoints, v.program)} pending · ≈ {money(v.value.pending)}
                          </p>
                        </div>
                      </div>
                      <BonusBadge view={v} />
                    </div>
                    <BonusProgress view={v} />
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        <div className="min-w-0 space-y-5">
          <Card>
            <CardHeader title="Which card should I use?" description="Best return by category from your open cards." />
            <div className="p-5 pt-4">
              {priority && (
                <div className="mb-4 rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-900 ring-1 ring-brand-100">
                  <p className="flex items-center gap-1.5 font-medium">
                    <SparkIcon size={16} /> Priority: finish your bonus
                  </p>
                  <p className="mt-1 text-brand-800">
                    Put everyday spending on the <strong>{priority.card.name}</strong> until you&apos;ve spent another{" "}
                    {money(priority.bonus.active!.remaining)} ({relativeDays(priority.bonus.active!.daysLeft ?? 0)}).
                  </p>
                </div>
              )}
              {picks.length === 0 ? (
                <p className="text-sm text-stone-500">Add cards from the catalog to see the best card for each category.</p>
              ) : (
                <ul className="divide-y divide-stone-100">
                  {picks.map((p) => (
                    <li key={p.key} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="text-xs text-stone-500">{p.label}</p>
                        <p className="truncate text-sm font-medium text-stone-900">{p.card.name}</p>
                      </div>
                      <span className="shrink-0 text-sm font-semibold text-stone-900 tabular">{percent(p.pct)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-xs text-stone-500">Returns use your point valuations. Foreign spending is net of FX fees.</p>
            </div>
          </Card>

          <Card>
            <CardHeader title="Upcoming annual fees" description="Next 12 months." />
            <div className="p-5 pt-4">
              {upcomingFees.length === 0 ? (
                <p className="text-sm text-stone-500">No annual fees coming up.</p>
              ) : (
                <ul className="space-y-3">
                  {upcomingFees.map((v) => (
                    <li key={v.card.id} className="flex items-center justify-between gap-3 text-sm">
                      <Link href={`/cards/view?id=${v.card.id}`} className="min-w-0 truncate text-stone-800 hover:text-brand-700">
                        {v.card.name}
                      </Link>
                      <span className="shrink-0 text-right">
                        <span className="font-medium text-stone-900">{money(v.fee!.amount)}</span>
                        <span className={cx("ml-2 text-xs", v.fee!.days <= 45 ? "text-amber-700" : "text-stone-500")}>
                          {formatDate(v.fee!.date, { year: false })}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Your next card"
              description={player ? `Top bonuses ${ctx.players.length > 1 ? `${player.name} is` : "you're"} eligible for.` : undefined}
              action={
                <Link href="/explore" className="text-sm font-medium text-brand-700 hover:underline">
                  Explore
                </Link>
              }
            />
            <ul className="space-y-2 p-5 pt-4">
              {ideas.map(({ card, value, elig }) => (
                <li key={card.slug}>
                  <Link href={`/explore/${card.slug}`} className="flex items-center gap-3 rounded-xl border border-stone-200 p-3 hover:bg-stone-50">
                    <CardArt from={card.art_from} to={card.art_to} network={card.network} size="xs" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-stone-900">{card.name}</p>
                      <p className="text-xs text-stone-500">
                        {money(value)} first-year value{elig.cautions.length ? " · see notes" : ""}
                      </p>
                    </div>
                    <ArrowRightIcon size={16} className="text-stone-300" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardHeader
              title="Credit snapshot"
              description={ctx.players.length > 1 && player ? player.name : undefined}
              action={
                <Link href="/credit" className="text-sm font-medium text-brand-700 hover:underline">
                  Details
                </Link>
              }
            />
            <div className="grid grid-cols-3 gap-3 p-5 pt-4 text-center">
              <div className="rounded-xl bg-stone-50 p-3">
                <p className="text-xs text-stone-500">Equifax</p>
                <p className="mt-1 text-lg font-semibold text-stone-900">{latestScore?.equifax ?? "—"}</p>
              </div>
              <div className="rounded-xl bg-stone-50 p-3">
                <p className="text-xs text-stone-500">TransUnion</p>
                <p className="mt-1 text-lg font-semibold text-stone-900">{latestScore?.transunion ?? "—"}</p>
              </div>
              <div className="rounded-xl bg-stone-50 p-3">
                <p className="text-xs text-stone-500">Inquiries, 12 mo</p>
                <p className="mt-1 text-lg font-semibold text-stone-900">{inquiries12}</p>
              </div>
            </div>
            {latestScore && <p className="-mt-2 px-5 pb-4 text-xs text-stone-500">Last score logged {formatDate(latestScore.date)}.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
