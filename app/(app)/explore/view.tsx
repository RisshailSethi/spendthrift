"use client";

import { useSearchParams } from "next/navigation";
import { useAppData } from "@/lib/use-app-data";
import { PageLoading } from "@/components/page-loading";
import Link from "next/link";
import { ExploreList, type ExploreCard } from "@/components/explore-list";
import { NextCardPlan } from "@/components/next-card-plan";
import { Card, CardHeader, Disclaimer, PageHeader, cx } from "@/components/ui";
import { planNextCards } from "@/lib/planner";
import { requireUser } from "@/lib/auth";
import { catalogBonusValue, catalogFirstYearValue, eligibilityFor, householdIncome } from "@/lib/calc";
import { loadViewContext } from "@/lib/cards";
import { formatDate } from "@/lib/dates";
import { networkTier, programAmount } from "@/lib/format";
import { planCard } from "../cards/actions";

export default function ExploreView() {
  const data = useAppData();
  const searchParams = Object.fromEntries(useSearchParams().entries()) as Record<string, string | undefined>;
  if (!data) return <PageLoading />;
  const user = requireUser();
  const ctx = loadViewContext(user.id);
  const player = ctx.players.find((p) => p.id === Number(searchParams.player)) ?? ctx.players[0] ?? null;
  const playerCards = ctx.allCards.filter((c) => c.player_id === player?.id);
  const household = householdIncome(ctx.players);
  const playerInquiries = ctx.inquiries.filter((i) => i.player_id === player?.id);
  const catalog = [...ctx.catalog.values()];

  const cards: ExploreCard[] = catalog.map((c) => {
    const program = ctx.programs.get(c.program_id);
    const elig = eligibilityFor(c, ctx.issuers.get(c.issuer_id), playerCards, ctx.catalog, player, household, ctx.today, {
      inquiries: playerInquiries,
    });
    return {
      slug: c.slug,
      name: c.name,
      issuer: ctx.issuers.get(c.issuer_id)?.name ?? c.issuer_id,
      issuerId: c.issuer_id,
      network: c.network,
      networkLabel: networkTier(c.network, c.tier),
      tier: null,
      kind: c.kind,
      programKind: program?.kind ?? "bank",
      fee: c.annual_fee,
      feeWaived: c.first_year_waived,
      bonusLabel: c.bonus_points ? programAmount(c.bonus_points, program) : "No bonus",
      bonusValue: catalogBonusValue(c, ctx.vals),
      firstYear: catalogFirstYearValue(c, ctx.vals),
      summary: c.bonus_summary,
      fx: c.fx_fee,
      art: [c.art_from, c.art_to],
      elig: { state: elig.state, label: elig.label, detail: elig.detail, cautions: elig.cautions },
      planned: playerCards.some((u) => u.catalog_slug === c.slug && u.status === "planned"),
      expires: c.offer_expires,
    };
  });

  const plan = player
    ? planNextCards({
        player,
        playerCards,
        inquiries: playerInquiries,
        spend: ctx.spend,
        catalog: ctx.catalog,
        issuers: ctx.issuers,
        vals: ctx.vals,
        householdIncome: household,
        today: ctx.today,
      })
    : null;

  const issuers = [...ctx.issuers.values()]
    .filter((i) => catalog.some((c) => c.issuer_id === i.id))
    .map((i) => ({ id: i.id, name: i.name }));

  return (
    <>
      <PageHeader
        title="Explore Canadian cards"
        description={`${catalog.length} cards with current welcome offers, ranked by first-year value and checked against your history and each bank's rules.`}
      />
      {ctx.players.length > 1 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-stone-500">Check eligibility for</span>
          {ctx.players.map((p) => (
            <Link
              key={p.id}
              href={`/explore?player=${p.id}`}
              className={cx("rounded-full px-3 py-1", player?.id === p.id ? "bg-ink text-white" : "bg-stone-200/60 text-stone-700 hover:bg-stone-200")}
            >
              {p.name}
            </Link>
          ))}
        </div>
      )}
      {player && (
        <Card id="plan" className="mb-6 scroll-mt-6">
          <CardHeader
            title={ctx.players.length > 1 ? `Next-card plan for ${player.name}` : "Your next-card plan"}
            description={
              plan?.mode === "plan"
                ? "Highest first-year value first, timed so each minimum spend fits your monthly spend and the bank rules."
                : "Top bonuses you can get today."
            }
          />
          <div className="p-5 pt-4">{plan && <NextCardPlan plan={plan} />}</div>
        </Card>
      )}
      <ExploreList cards={cards} issuers={issuers} playerId={player?.id ?? null} planAction={planCard} />
      <Disclaimer className="mt-8">
        Offers were last checked {formatDate(catalog[0]?.verified_at)}. Banks change offers often and may target different offers to
        different people, so confirm the terms on the issuer&apos;s site before applying. Values use your point valuations
        (Points page). Eligibility is an estimate based on each bank&apos;s typical rules and what you&apos;ve entered.
      </Disclaimer>
    </>
  );
}
