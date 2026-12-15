"use client";

import { useSearchParams } from "next/navigation";
import { useAppData } from "@/lib/use-app-data";
import { PageLoading } from "@/components/page-loading";
import Link from "next/link";
import { BonusBadge, BonusProgress } from "@/components/bonus-progress";
import { CardArt } from "@/components/card-art";
import { CardForm } from "@/components/card-form";
import { CardLifecycle } from "@/components/card-lifecycle";
import { SpendHistory } from "@/components/spend-history";
import { ConfirmSubmit, ModalForm } from "@/components/forms";
import { ArrowLeftIcon, CardIcon, CheckIcon, InfoIcon, TrashIcon } from "@/components/icons";
import { Badge, ButtonLink, Card, CardHeader, EmptyState, cx } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { buildCardView, loadViewContext, STATUS_META } from "@/lib/cards";
import { categoryLabel } from "@/lib/categories";
import { feesPaid } from "@/lib/calc";
import { getInquiries, getIssuers, getPrograms, getReferrals, getUserCard } from "@/lib/data";
import { formatDate, formatMonth, relativeDays } from "@/lib/dates";
import { money, networkLabel, number, percent, programAmount, rateLabel } from "@/lib/format";
import { approveCard, closeCard, deleteCard, saveCard } from "../actions";

export default function CardDetailView() {
  const data = useAppData();
  const searchParams = Object.fromEntries(useSearchParams().entries()) as Record<string, string | undefined>;
  const params = { id: searchParams.id ?? "" };
  if (!data) return <PageLoading />;
  const user = requireUser();
  const card = getUserCard(user.id, Number(params.id));
  if (!card) {
    return (
      <EmptyState
        icon={<CardIcon size={22} />}
        title="Card not found"
        description="It may have been deleted, or it was saved in a different browser."
        action={<ButtonLink href="/cards">Back to my cards</ButtonLink>}
      />
    );
  }
  const ctx = loadViewContext(user.id);
  const view = buildCardView(card, ctx);
  const { catalog, program, issuer, fee, bonus } = view;
  const status = STATUS_META[card.status];
  const inquiries = getInquiries(user.id).filter((i) => i.user_card_id === card.id);
  const referrals = getReferrals(user.id).filter((r) => r.user_card_id === card.id);
  const paid = feesPaid(card, ctx.today);
  const cpp = card.program_id ? ctx.vals.get(card.program_id) ?? 1 : 1;

  const timeline = [
    { label: "Planned", date: card.planned_for ? `${card.planned_for}-01` : null, display: formatMonth(card.planned_for), show: card.status === "planned" },
    { label: "Applied", date: card.applied_date, display: formatDate(card.applied_date), show: !!card.applied_date },
    { label: card.status === "denied" ? "Denied" : "Approved", date: card.approved_date, display: formatDate(card.approved_date), show: !!card.approved_date },
    ...card.product_changes.map((p, i) => ({
      label: `Switched to ${ctx.catalog.get(p.to_slug)?.name ?? p.to_slug}`,
      date: p.date,
      display: formatDate(p.date),
      show: true,
      key: `pc-${i}`,
    })),
    { label: "Bonus fully posted", date: card.bonus_received_date, display: formatDate(card.bonus_received_date), show: !!card.bonus_received_date },
    { label: "Next annual fee", date: fee?.date ?? null, display: fee ? `${formatDate(fee.date)} · ${money(fee.amount)}` : "", show: !!fee },
    { label: "Closed", date: card.closed_date, display: formatDate(card.closed_date), show: !!card.closed_date },
  ].filter((t) => t.show);

  return (
    <>
      <Link href="/cards" className="mb-4 inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-900">
        <ArrowLeftIcon size={16} /> Back to my cards
      </Link>

      {(searchParams.created || searchParams.planned || searchParams.saved) && (
        <div className="mb-5 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 ring-1 ring-emerald-200">
          <CheckIcon size={16} />
          {searchParams.planned
            ? "Added to your plan. Update the status when you apply."
            : searchParams.saved
              ? "Changes saved."
              : "Card added. Keep your spend up to date to track the bonus."}
        </div>
      )}

      <div className="flex flex-col gap-6 md:flex-row md:items-center">
        <CardArt from={view.art[0]} to={view.art[1]} network={card.network} size="lg" name={card.name} className="md:w-72" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-2">
            <Badge tone={status.tone}>{status.label}</Badge>
            <BonusBadge view={view} />
            {card.kind === "business" && <Badge tone="gray">Business</Badge>}
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">{card.name}</h1>
          <p className="mt-1 text-sm text-stone-500">
            {[card.issuer_name, networkLabel(card.network), program?.name, view.player && ctx.players.length > 1 ? view.player.name : null]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {card.status === "pending" && (
              <ModalForm label="Mark approved" title="Mark as approved" action={approveCard} submitLabel="Save" icon={false}>
                <input type="hidden" name="card_id" value={card.id} />
                <div>
                  <label className="label" htmlFor="approve-date">Approval date</label>
                  <input id="approve-date" name="approved_date" type="date" defaultValue={ctx.today} required className="input" />
                  <p className="hint">Bonus deadlines are recalculated from this date.</p>
                </div>
                <div>
                  <label className="label" htmlFor="approve-limit">Credit limit</label>
                  <input id="approve-limit" name="credit_limit" type="number" min={0} step="any" className="input" />
                </div>
              </ModalForm>
            )}
            {card.status === "active" && (
              <ModalForm label="Close card" title="Close this card" variant="secondary" action={closeCard} submitLabel="Close card" icon={false}>
                <input type="hidden" name="card_id" value={card.id} />
                <p className="text-sm text-stone-600">
                  Before closing, consider asking for a retention offer or switching to a no-fee card to keep your credit history. Use
                  &ldquo;Switch product&rdquo; below for a switch.
                </p>
                <div>
                  <label className="label" htmlFor="close-date">Closed on</label>
                  <input id="close-date" name="closed_date" type="date" defaultValue={ctx.today} required className="input" />
                </div>
              </ModalForm>
            )}
          </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          {bonus.hasBonus && (
            <Card>
              <CardHeader
                title="Welcome bonus"
                description={`${programAmount(bonus.totalPoints, program)} total · worth about ${money(view.value.earned + view.value.pending)}`}
              />
              <div className="p-5">
                <BonusProgress view={view} detailed />
              </div>
            </Card>
          )}

          {card.status !== "planned" && card.status !== "denied" && (
            <SpendHistory cardId={card.id} entries={view.entries} today={ctx.today} />
          )}

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {timeline.length > 0 && (
              <Card className="p-5">
                <h2 className="text-sm font-semibold text-stone-900">Timeline</h2>
                <ol className="mt-4 space-y-4 border-l border-stone-200 pl-4">
                  {timeline.map((t) => (
                    <li key={"key" in t ? t.key : t.label} className="relative">
                      <span
                        className={cx(
                          "absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full ring-4 ring-white",
                          t.date && t.date <= ctx.today ? "bg-brand-600" : "bg-stone-300"
                        )}
                      />
                      <p className="text-xs text-stone-500">{t.label}</p>
                      <p className="text-sm font-medium text-stone-900">{t.display}</p>
                    </li>
                  ))}
                </ol>
                {fee && (
                  <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
                    Annual fee {relativeDays(fee.days)}. Call before it posts to ask for a retention offer, or switch to a no-fee card.
                  </p>
                )}
              </Card>
            )}

            {catalog && (
              <Card className="p-5">
                <h2 className="text-sm font-semibold text-stone-900">Earn rates</h2>
                <ul className="mt-3 space-y-2 text-sm">
                  {catalog.earn_rates.map((e) => (
                    <li key={`${e.cat}-${e.label}`} className="flex justify-between gap-3">
                      <span className="text-stone-600">{e.label ?? categoryLabel(e.cat)}</span>
                      <span className="whitespace-nowrap font-medium text-stone-900">
                        {rateLabel(e.rate, program)} <span className="font-normal text-stone-400">≈ {percent(e.rate * cpp)}</span>
                      </span>
                    </li>
                  ))}
                  <li className="flex justify-between gap-3">
                    <span className="text-stone-600">Everything else</span>
                    <span className="whitespace-nowrap font-medium text-stone-900">
                      {rateLabel(catalog.base_rate, program)}{" "}
                      <span className="font-normal text-stone-400">≈ {percent(catalog.base_rate * cpp)}</span>
                    </span>
                  </li>
                </ul>
                {catalog.earn_note && <p className="mt-3 text-xs text-stone-500">{catalog.earn_note}</p>}
                <Link href={`/explore/${catalog.slug}`} className="mt-4 inline-block text-sm font-medium text-brand-700 hover:underline">
                  Full card details
                </Link>
              </Card>
            )}
          </div>
        </div>

        <aside className="space-y-5">
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-stone-900">At a glance</h2>
            <dl className="mt-4 space-y-3 text-sm">
              {[
                ["Credit limit", money(card.credit_limit)],
                ["Annual fee", card.annual_fee ? `${money(card.annual_fee)}${card.first_year_waived ? " (first year free)" : ""}` : "None"],
                ["Fees paid so far", money(paid)],
                ["Bonus earned", money(view.value.earned)],
                ["Net value so far", money(view.value.earned - paid)],
                ["Account age", view.ageYears !== null ? `${view.ageYears.toFixed(1)} years` : "—"],
                ["Statement closes", card.statement_day ? `Day ${card.statement_day}` : "—"],
                ["FX fee", card.fx_fee !== null ? percent(card.fx_fee) : "—"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4">
                  <dt className="text-stone-500">{k}</dt>
                  <dd className="text-right font-medium text-stone-900">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>

          {(issuer || view.againEligibility) && (
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-stone-900">{issuer ? `${issuer.name} bonus rule` : "Bonus rule"}</h2>
              {issuer && <p className="mt-2 text-sm leading-6 text-stone-600">{issuer.rule_summary}</p>}
              {view.againEligibility && (
                <div className="mt-3 flex items-start gap-2 rounded-lg bg-stone-50 px-3 py-2 text-xs leading-5 text-stone-700">
                  <InfoIcon size={14} className="mt-0.5 shrink-0" />
                  <span>
                    <strong>{view.againEligibility.label}.</strong> {view.againEligibility.detail}
                  </span>
                </div>
              )}
            </Card>
          )}

          {(card.status === "active" || card.status === "closed") && <CardLifecycle card={card} catalog={ctx.catalog} today={ctx.today} />}

          {(inquiries.length > 0 || referrals.length > 0) && (
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-stone-900">Linked records</h2>
              <ul className="mt-3 space-y-2 text-sm text-stone-600">
                {inquiries.map((i) => (
                  <li key={`i-${i.id}`}>
                    Hard inquiry · {formatDate(i.date)} · {[i.equifax && "Equifax", i.transunion && "TransUnion"].filter(Boolean).join(" + ") || "Bureau unknown"}
                  </li>
                ))}
                {referrals.map((r) => (
                  <li key={`r-${r.id}`}>
                    Referral · {formatDate(r.date)} · {number(r.points)} points
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card className="border-red-100 p-5">
            <h2 className="text-sm font-semibold text-stone-900">Delete card</h2>
            <p className="mt-1 text-sm text-stone-500">Removes it from your history. Use “Close card” instead if you cancelled it.</p>
            <form action={deleteCard} className="mt-3">
              <input type="hidden" name="card_id" value={card.id} />
              <ConfirmSubmit
                message={`Delete ${card.name}? This can't be undone.`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50"
              >
                <TrashIcon size={14} /> Delete
              </ConfirmSubmit>
            </form>
          </Card>
        </aside>
      </div>

      <section id="edit" className="mt-10 scroll-mt-6">
        <h2 className="mb-1 text-lg font-semibold text-stone-900">Edit card</h2>
        <p className="mb-4 text-sm text-stone-500">Update dates, bonus tiers, limits and notes.</p>
        <CardForm
          key={card.updated_at}
          action={saveCard}
          mode="edit"
          values={{ ...card, id: card.id }}
          issuers={getIssuers().map((i) => ({ id: i.id, name: i.name }))}
          programs={getPrograms().map((p) => ({ id: p.id, name: p.name, kind: p.kind }))}
          players={ctx.players.map((p) => ({ id: p.id, name: p.name }))}
        />
      </section>
    </>
  );
}
