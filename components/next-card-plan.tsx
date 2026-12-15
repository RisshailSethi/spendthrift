import Link from "next/link";
import { formatMonth } from "@/lib/dates";
import { money } from "@/lib/format";
import type { Plan } from "@/lib/planner";
import { CardArt } from "./card-art";
import { ArrowRightIcon, InfoIcon } from "./icons";
import { Badge } from "./ui";

const SKIP_LABEL = { ineligible: "Not eligible yet", capacity: "Over spend capacity", velocity: "Too many recent apps", income: "Income" } as const;

/** The next-card plan (or the plain ranking when monthly spend isn't set). */
export function NextCardPlan({ plan, limit, showSkipped = true }: { plan: Plan; limit?: number; showSkipped?: boolean }) {
  const picks = limit ? plan.picks.slice(0, limit) : plan.picks;
  return (
    <div className="space-y-3">
      {plan.mode === "ranking" && (
        <p className="flex gap-2 rounded-lg bg-sky-50 px-3 py-2 text-xs leading-5 text-sky-900">
          <InfoIcon size={14} className="mt-0.5 shrink-0" />
          <span>
            These are the top bonuses you&apos;re eligible for today.{" "}
            <Link href="/settings" className="font-medium underline">
              Add your typical monthly spend
            </Link>{" "}
            to get a month-by-month plan that fits your spending.
          </span>
        </p>
      )}
      {plan.mode === "plan" && plan.monthlySpend !== null && (
        <p className="text-xs text-stone-500">
          Based on {money(plan.monthlySpend)}/month of spend
          {plan.committed[0] > 0 && <>, with {money(Math.round(plan.committed[0]))} this month already going to bonuses in progress</>}.
        </p>
      )}
      {picks.length === 0 ? (
        <p className="text-sm text-stone-500">
          {plan.mode === "plan" ? "No card fits your spend in the next 12 months." : "No eligible bonuses right now."}
        </p>
      ) : (
        <ol className="space-y-2">
          {picks.map((p) => (
            <li key={p.card.slug}>
              <Link href={`/explore/${p.card.slug}`} className="flex items-start gap-3 rounded-xl border border-stone-200 p-3 hover:bg-stone-50">
                <CardArt from={p.card.art_from} to={p.card.art_to} network={p.card.network} size="xs" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-stone-900">{p.card.name}</p>
                  <p className="text-xs text-stone-500">
                    {plan.mode === "plan" ? <>Apply {formatMonth(p.applyOn)} · </> : null}
                    {money(p.value)} first-year value
                  </p>
                  {plan.mode === "plan" && <p className="mt-1 text-xs leading-5 text-stone-500">{p.why}</p>}
                </div>
                <ArrowRightIcon size={16} className="mt-0.5 shrink-0 text-stone-300" />
              </Link>
            </li>
          ))}
        </ol>
      )}
      {limit && plan.picks.length > limit && (
        <Link href="/explore#plan" className="inline-block text-sm font-medium text-brand-700 hover:underline">
          See all {plan.picks.length} in the plan
        </Link>
      )}
      {showSkipped && plan.skipped.length > 0 && (
        <details className="rounded-xl border border-stone-200 px-3 py-2 text-sm">
          <summary className="cursor-pointer font-medium text-stone-700">Why some high-value cards aren&apos;t in the plan</summary>
          <ul className="mt-2 space-y-2">
            {plan.skipped.map((s) => (
              <li key={s.card.slug}>
                <p className="text-stone-900">
                  {s.card.name} <span className="text-stone-500">· {money(s.value)}</span>{" "}
                  <Badge tone="gray" className="ml-1">{SKIP_LABEL[s.reason]}</Badge>
                </p>
                <p className="text-xs leading-5 text-stone-500">{s.why}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
