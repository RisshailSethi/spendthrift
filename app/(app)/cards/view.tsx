"use client";

import { useSearchParams } from "next/navigation";
import { useAppData } from "@/lib/use-app-data";
import { PageLoading } from "@/components/page-loading";
import Link from "next/link";
import { BonusBadge, BonusProgress } from "@/components/bonus-progress";
import { CardArt } from "@/components/card-art";
import { CardIcon, PlusIcon } from "@/components/icons";
import { Badge, ButtonLink, Card, EmptyState, PageHeader, Stat, Tabs, cx } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { buildCardView, loadViewContext, STATUS_META, type CardView } from "@/lib/cards";
import { daysBetween, formatDate, formatMonth, relativeDays } from "@/lib/dates";
import { money, networkLabel, number, programAmount } from "@/lib/format";
import type { CardStatus } from "@/lib/types";

const TABS: { key: CardStatus; label: string }[] = [
  { key: "active", label: "Open" },
  { key: "pending", label: "Applied" },
  { key: "planned", label: "Planned" },
  { key: "closed", label: "Closed" },
  { key: "denied", label: "Denied" },
];

function CardRow({ view, showPlayer, today }: { view: CardView; showPlayer: boolean; today: string }) {
  const { card, catalog, bonus, fee, program } = view;
  const meta: string[] = [card.issuer_name];
  if (card.network) meta.push(networkLabel(card.network));
  if (card.kind === "business") meta.push("Business");

  const facts: { label: string; value: string }[] = [];
  if (card.status === "planned") facts.push({ label: "Planned for", value: formatMonth(card.planned_for) });
  if ((card.status === "planned" || card.status === "pending") && bonus.totalPoints > 0) {
    facts.push({ label: "Bonus", value: `up to ${programAmount(bonus.totalPoints, program)}` });
  }
  if (card.status === "pending" && card.applied_date) {
    facts.push({ label: "Applied", value: `${formatDate(card.applied_date)} (${relativeDays(-daysBetween(card.applied_date, today))})` });
  }
  if (card.status === "active" || card.status === "closed") {
    facts.push({
      label: "Opened",
      value: `${formatDate(card.approved_date)}${view.ageYears !== null ? ` · ${view.ageYears.toFixed(1)} yrs` : ""}`,
    });
    if (card.credit_limit) facts.push({ label: "Limit", value: money(card.credit_limit) });
  }
  if (card.status === "closed") facts.push({ label: "Closed", value: formatDate(card.closed_date) });
  if (card.status === "denied") {
    facts.push({ label: "Applied", value: formatDate(card.applied_date) });
    if (card.denial_reason) facts.push({ label: "Reason", value: card.denial_reason });
  }
  if (card.status !== "closed" && card.status !== "denied") {
    facts.push({
      label: "Annual fee",
      value: card.annual_fee > 0 ? `${money(card.annual_fee)}${card.first_year_waived ? " (yr 1 free)" : ""}` : "None",
    });
  }
  if (fee) facts.push({ label: "Next fee", value: `${formatDate(fee.date)} (${relativeDays(fee.days)})` });
  if (view.value.earned > 0) facts.push({ label: "Bonus earned", value: money(view.value.earned) });

  const showBonus = bonus.hasBonus && !bonus.complete && card.status === "active";

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start gap-4">
        <CardArt from={view.art[0]} to={view.art[1]} network={card.network} size="sm" className="hidden sm:flex" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <Link href={`/cards/view?id=${card.id}`} className="font-semibold text-stone-900 hover:text-brand-700">
                {card.name}
              </Link>
              <p className="text-xs text-stone-500">
                {meta.join(" · ")}
                {showPlayer && view.player && <> · <span className="font-medium text-stone-700">{view.player.name}</span></>}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <BonusBadge view={view} />
              {fee && fee.days <= 45 && <Badge tone="amber">Fee {relativeDays(fee.days)}</Badge>}
              {card.status === "closed" && view.againEligibility && (
                <Badge tone={view.againEligibility.state === "eligible" ? "green" : "gray"}>
                  {view.againEligibility.state === "eligible" ? "Bonus eligible again" : view.againEligibility.label}
                </Badge>
              )}
            </div>
          </div>
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {facts.map((f) => (
              <div key={f.label}>
                <dt className="text-xs text-stone-500">{f.label}</dt>
                <dd className="font-medium text-stone-800">{f.value}</dd>
              </div>
            ))}
          </dl>
          {showBonus && (
            <div className="mt-4 border-t border-stone-100 pt-4">
              <BonusProgress view={view} />
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

export default function CardsView() {
  const data = useAppData();
  const searchParams = Object.fromEntries(useSearchParams().entries()) as Record<string, string | undefined>;
  if (!data) return <PageLoading />;
  const user = requireUser();
  const ctx = loadViewContext(user.id);
  const playerFilter = Number(searchParams.player) || null;
  const scoped = ctx.allCards.filter((c) => !playerFilter || c.player_id === playerFilter);
  const views = scoped.map((c) => buildCardView(c, ctx));
  const counts = Object.fromEntries(TABS.map((t) => [t.key, views.filter((v) => v.card.status === t.key).length])) as Record<CardStatus, number>;
  const tab = (TABS.find((t) => t.key === searchParams.tab)?.key ?? (counts.active || !views.length ? "active" : TABS.find((t) => counts[t.key])?.key)) as CardStatus;
  const list = views.filter((v) => v.card.status === tab);

  const open = views.filter((v) => v.card.status === "active");
  const totalLimit = open.reduce((s, v) => s + (v.card.credit_limit ?? 0), 0);
  const yearlyFees = open.reduce((s, v) => s + v.card.annual_fee, 0);
  const opened12 = views.filter((v) => v.card.approved_date && daysBetween(v.card.approved_date, ctx.today) <= 365).length;
  const opened24 = views.filter((v) => v.card.approved_date && daysBetween(v.card.approved_date, ctx.today) <= 730).length;
  const ages = open.map((v) => v.ageYears).filter((a): a is number => a !== null);
  const avgAge = ages.length ? ages.reduce((s, a) => s + a, 0) / ages.length : null;

  const qs = (params: Record<string, string | number | null>) => {
    const sp = new URLSearchParams();
    const merged = { tab, player: playerFilter, ...params };
    Object.entries(merged).forEach(([k, v]) => {
      if (v !== null && v !== undefined) sp.set(k, String(v));
    });
    return `/cards?${sp.toString()}`;
  };

  return (
    <>
      <PageHeader
        title="My cards"
        description="Every card you hold, plan to open, or have closed — with bonus progress and fee dates."
        actions={
          <ButtonLink href="/cards/new">
            <PlusIcon size={16} /> Add a card
          </ButtonLink>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Open cards" value={number(open.length)} sub={totalLimit ? `${money(totalLimit)} total limit` : "No limits entered yet"} />
        <Stat label="Opened, last 12 months" value={number(opened12)} sub={`${number(opened24)} in the last 24 months`} />
        <Stat label="Annual fees (yearly)" value={money(yearlyFees)} sub="Across open cards" />
        <Stat label="Average account age" value={avgAge !== null ? `${avgAge.toFixed(1)} yrs` : "—"} sub="Open cards only" />
      </div>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          active={tab}
          tabs={TABS.map((t) => ({ key: t.key, label: t.label, count: counts[t.key], href: qs({ tab: t.key }) }))}
        />
        {ctx.players.length > 1 && (
          <div className="flex gap-1 text-sm">
            <Link
              href={qs({ player: null })}
              className={cx("rounded-full px-3 py-1", !playerFilter ? "bg-ink text-white" : "text-stone-600 hover:bg-stone-200/60")}
            >
              Everyone
            </Link>
            {ctx.players.map((p) => (
              <Link
                key={p.id}
                href={qs({ player: p.id })}
                className={cx("rounded-full px-3 py-1", playerFilter === p.id ? "bg-ink text-white" : "text-stone-600 hover:bg-stone-200/60")}
              >
                {p.name}
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="mt-5 space-y-3">
        {list.length === 0 ? (
          <EmptyState
            icon={<CardIcon size={22} />}
            title={
              tab === "active"
                ? "No open cards yet"
                : tab === "planned"
                  ? "Nothing planned"
                  : `No ${TABS.find((t) => t.key === tab)?.label.toLowerCase()} cards`
            }
            description={
              tab === "planned"
                ? "Browse the Canadian card catalog and add the cards you want to apply for next."
                : "Add the cards you already have — the bonus, fee and deadlines fill in from our catalog."
            }
            action={
              tab === "planned" ? (
                <ButtonLink href="/explore" variant="secondary">Explore cards</ButtonLink>
              ) : (
                <ButtonLink href="/cards/new"><PlusIcon size={16} /> Add a card</ButtonLink>
              )
            }
          />
        ) : (
          list.map((v) => <CardRow key={v.card.id} view={v} showPlayer={ctx.players.length > 1} today={ctx.today} />)
        )}
      </div>
    </>
  );
}
