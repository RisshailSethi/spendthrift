"use client";

import { useAppData } from "@/lib/use-app-data";
import { PageLoading } from "@/components/page-loading";
import Link from "next/link";
import { CardArt } from "@/components/card-art";
import { ArrowLeftIcon, CheckIcon, ExternalIcon, InfoIcon } from "@/components/icons";
import { Badge, ButtonLink, Card, CardHeader, Disclaimer, buttonClass, type Tone } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { catalogBonusValue, eligibilityFor, householdIncome } from "@/lib/calc";
import { RuleSource } from "@/components/rule-source";
import { loadViewContext } from "@/lib/cards";
import { categoryLabel } from "@/lib/categories";
import { formatDate } from "@/lib/dates";
import { money, networkTier, percent, programAmount, rateLabel } from "@/lib/format";
import { planCard } from "../../cards/actions";

const ELIG_TONE: Record<string, Tone> = { eligible: "green", cooldown: "amber", held: "blue", once: "gray" };

export default function ExploreCardView({ slug }: { slug: string }) {
  const data = useAppData();
  if (!data) return <PageLoading />;
  const params = { slug };
  const user = requireUser();
  const ctx = loadViewContext(user.id);
  const card = ctx.catalog.get(params.slug);
  if (!card) return null;
  const issuer = ctx.issuers.get(card.issuer_id);
  const program = ctx.programs.get(card.program_id);
  const cpp = ctx.vals.get(card.program_id) ?? 1;
  const bonusValue = catalogBonusValue(card, ctx.vals);
  const firstYearFee = card.first_year_waived ? 0 : card.annual_fee;
  const household = householdIncome(ctx.players);
  const eligibility = ctx.players.map((p) => ({
    player: p,
    elig: eligibilityFor(card, issuer, ctx.allCards.filter((c) => c.player_id === p.id), ctx.catalog, p, household, ctx.today, {
      inquiries: ctx.inquiries.filter((i) => i.player_id === p.id),
    }),
  }));
  const anyPlanned = ctx.allCards.some((c) => c.catalog_slug === card.slug && c.status === "planned");
  const transfers = program?.transferable;

  return (
    <>
      <Link href="/explore" className="mb-4 inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-900">
        <ArrowLeftIcon size={16} /> All cards
      </Link>

      <div className="flex flex-col gap-6 md:flex-row md:items-center">
        <CardArt from={card.art_from} to={card.art_to} network={card.network} size="lg" name={card.name} className="md:w-80" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-2">
            <Badge tone="gray">{issuer?.name}</Badge>
            <Badge tone="gray">{networkTier(card.network, card.tier)}</Badge>
            {card.kind === "business" && <Badge tone="gray">Business</Badge>}
            {card.is_charge && <Badge tone="gray">Charge card</Badge>}
            {card.fx_fee === 0 && <Badge tone="blue">No FX fees</Badge>}
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">{card.name}</h1>
          {card.best_for && <p className="mt-2 text-stone-600">{card.best_for}</p>}
          <div className="mt-5 flex flex-wrap gap-2">
            {!anyPlanned && (
              <form action={planCard}>
                <input type="hidden" name="slug" value={card.slug} />
                <button className={buttonClass("primary")}>Add to my plan</button>
              </form>
            )}
            <ButtonLink href={`/cards/new?card=${card.slug}`} variant="secondary">
              I have this card
            </ButtonLink>
            {issuer?.website && (
              <a href={issuer.website} target="_blank" rel="noopener noreferrer" className={buttonClass("ghost")}>
                {issuer.short_name} website <ExternalIcon size={14} />
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <Card>
            <CardHeader title="Welcome offer" description={card.bonus_summary} />
            <div className="p-5">
              {card.bonus_tiers.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[420px] text-sm">
                    <thead>
                      <tr className="border-b border-stone-200">
                        <th className="table-head px-0">Earn</th>
                        <th className="table-head">Spend (total)</th>
                        <th className="table-head">Within</th>
                        <th className="table-head text-right">Worth</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {card.bonus_tiers.map((t, i) => (
                        <tr key={i}>
                          <td className="py-3 pr-4">
                            <p className="font-medium text-stone-900">{programAmount(t.points, program)}</p>
                            {t.note && <p className="text-xs text-stone-500">{t.note}</p>}
                          </td>
                          <td className="table-cell">
                            {t.from !== undefined
                              ? t.spend > 1
                                ? `${money(t.spend)} in the window`
                                : t.spend === 1
                                  ? "Any purchase in the window"
                                  : "Nothing — posts automatically"
                              : t.spend > 0
                                ? money(t.spend)
                                : "First purchase"}
                          </td>
                          <td className="table-cell">
                            {t.from !== undefined
                              ? `Months ${Math.floor(t.from / 30.44) + 1}–${Math.ceil(t.days / 30.44)}`
                              : t.days >= 60
                                ? `${Math.round(t.days / 30.4)} months`
                                : `${t.days} days`}
                          </td>
                          <td className="table-cell text-right font-medium text-stone-900">{money((t.points * cpp) / 100)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-stone-500">This card has no welcome bonus right now.</p>
              )}
              <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl bg-stone-50 p-4 text-center">
                <div>
                  <p className="text-xs text-stone-500">Bonus value</p>
                  <p className="mt-1 text-lg font-semibold text-stone-900">{money(bonusValue)}</p>
                </div>
                <div>
                  <p className="text-xs text-stone-500">First-year fee</p>
                  <p className="mt-1 text-lg font-semibold text-stone-900">{money(firstYearFee)}</p>
                </div>
                <div>
                  <p className="text-xs text-stone-500">First-year value</p>
                  <p className="mt-1 text-lg font-semibold text-brand-700">{money(bonusValue - firstYearFee)}</p>
                </div>
              </div>
              <p className="mt-3 text-xs text-stone-500">
                Valued at {cpp}¢ per {program?.kind === "cashback" ? "cent" : "point"} ({program?.name}). Change valuations on the Points page.
                {card.offer_expires && ` Offer ends ${formatDate(card.offer_expires)}.`}
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader title="Earn rates" description={`Return on spending at your valuation of ${cpp}¢ per point.`} />
            <div className="p-5">
              <ul className="divide-y divide-stone-100">
                {card.earn_rates.map((e) => (
                  <li key={`${e.cat}-${e.label}`} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                    <span className="text-stone-700">{e.label ?? categoryLabel(e.cat)}</span>
                    <span className="whitespace-nowrap">
                      <span className="font-semibold text-stone-900">{rateLabel(e.rate, program)}</span>
                      <span className="ml-2 text-stone-500">≈ {percent(e.rate * cpp)}</span>
                    </span>
                  </li>
                ))}
                <li className="flex items-center justify-between gap-4 py-2.5 text-sm">
                  <span className="text-stone-700">Everything else</span>
                  <span className="whitespace-nowrap">
                    <span className="font-semibold text-stone-900">{rateLabel(card.base_rate, program)}</span>
                    <span className="ml-2 text-stone-500">≈ {percent(card.base_rate * cpp)}</span>
                  </span>
                </li>
              </ul>
              {card.earn_note && <p className="mt-3 text-xs text-stone-500">{card.earn_note}</p>}
            </div>
          </Card>

          <Card>
            <CardHeader title="Perks" />
            <ul className="space-y-2 p-5">
              {card.perks.map((p) => (
                <li key={p} className="flex gap-2 text-sm text-stone-700">
                  <CheckIcon size={16} className="mt-0.5 shrink-0 text-brand-600" /> {p}
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <aside className="space-y-5">
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-stone-900">Can you get the bonus?</h2>
            <ul className="mt-4 space-y-4">
              {eligibility.map(({ player, elig }) => (
                <li key={player.id}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-stone-800">{ctx.players.length > 1 ? player.name : "You"}</span>
                    <Badge tone={ELIG_TONE[elig.state] ?? "gray"}>{elig.label}</Badge>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-stone-500">{elig.detail}</p>
                  <RuleSource elig={elig} />
                  {elig.cautions.map((c) => (
                    <p key={c} className="mt-2 flex gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-xs leading-5 text-amber-900">
                      <InfoIcon size={14} className="mt-0.5 shrink-0" /> {c}
                    </p>
                  ))}
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold text-stone-900">Requirements and fees</h2>
            <dl className="mt-4 space-y-3 text-sm">
              {[
                ["Annual fee", card.annual_fee ? `${money(card.annual_fee)}${card.first_year_waived ? " (first year free)" : ""}` : "None"],
                ["Fee note", card.fee_note],
                ["Income needed", card.min_personal_income ? `${money(card.min_personal_income)} personal or ${money(card.min_household_income)} household` : "No published minimum"],
                ["Foreign transaction fee", card.fx_fee ? percent(card.fx_fee) : "None"],
                ["Rewards program", program?.name],
                ["Points transfer", transfers ? "Yes — see the Points page" : "No"],
              ]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4">
                    <dt className="text-stone-500">{k}</dt>
                    <dd className="text-right font-medium text-stone-900">{v}</dd>
                  </div>
                ))}
            </dl>
          </Card>

          {issuer && (
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-stone-900">{issuer.name} bonus rules</h2>
              <p className="mt-2 text-sm leading-6 text-stone-600">{issuer.rule_summary}</p>
              {issuer.tips.length > 0 && (
                <ul className="mt-3 list-disc space-y-1.5 pl-4 text-xs leading-5 text-stone-500">
                  {issuer.tips.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          <Disclaimer>
            Offer last checked {formatDate(card.verified_at)}. Confirm the current terms with {issuer?.name ?? "the issuer"} before
            applying — offers can change or be targeted.
          </Disclaimer>
        </aside>
      </div>
    </>
  );
}
