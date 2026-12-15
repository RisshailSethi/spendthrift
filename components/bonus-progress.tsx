import { setMilestoneStatus, updateSpend } from "@/app/(app)/cards/actions";
import type { MilestoneView } from "@/lib/calc";
import type { CardView } from "@/lib/cards";
import { formatDate, relativeDays } from "@/lib/dates";
import { money, programAmount } from "@/lib/format";
import { CheckIcon } from "./icons";
import { SpendUpdater } from "./spend-updater";
import { Badge, ProgressBar, cx } from "./ui";

function milestoneDetail(m: MilestoneView): string {
  const parts: string[] = [];
  if (m.windowed) {
    const range = m.opens && m.deadline ? ` between ${formatDate(m.opens)} and ${formatDate(m.deadline)}` : "";
    if (m.spend > 1) parts.push(`Spend ${money(m.spend)}${range || " in the window"}`);
    else if (m.spend === 1) parts.push(`Make a purchase${range || " in the window"}`);
    else parts.push(m.deadline ? `Posts automatically by about ${formatDate(m.deadline)}` : "Posts automatically");
    if (m.state === "scheduled" && m.opens) parts.push(`opens ${relativeDays(daysUntil(m.opens))}`);
    if (m.state === "scheduled" && !m.opens) parts.push("dates set once you're approved");
    if (m.state === "window" && m.daysLeft !== null) parts.push(`window open, ${relativeDays(m.daysLeft)} to go`);
    if (m.state === "window" && m.spend > 1) parts.push(`${money(m.spent)} logged in the window`);
    if (m.state === "awaiting")
      parts.push(
        m.spend === 0
          ? "waiting for points"
          : m.remaining <= 0
            ? "window spend met, points should post soon"
            : "if you made the qualifying spend, points should post soon"
      );
  } else if (m.state !== "posted" && m.state !== "missed") {
    const by = m.deadline ? ` by ${formatDate(m.deadline)}` : "";
    parts.push(m.spend > 0 ? `Spend ${money(m.spend)} total${by}` : `Make your first purchase${by}`);
    if (m.state === "active" && m.daysLeft !== null) parts.push(relativeDays(m.daysLeft));
    if (m.state === "awaiting") parts.push("requirement met, waiting for points");
    if (m.state === "overdue") parts.push("deadline passed");
  }
  if (m.state === "posted") parts.push(m.posted_date ? `Posted ${formatDate(m.posted_date)}` : "Posted");
  if (m.state === "missed") parts.push("Missed");
  return parts.join(" · ");
}

function daysUntil(iso: string) {
  const [y, mo, d] = iso.split("-").map(Number);
  const now = new Date();
  return Math.round((Date.UTC(y, mo - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000);
}

export function BonusBadge({ view }: { view: CardView }) {
  const { bonus } = view;
  if (!bonus.hasBonus) return null;
  if (bonus.complete) return <Badge tone="green"><CheckIcon size={12} /> Bonus earned</Badge>;
  if (view.card.status !== "active") return null;
  if (bonus.overdue.length) return <Badge tone="red">Deadline passed</Badge>;
  if (bonus.active && bonus.active.daysLeft !== null) {
    const d = bonus.active.daysLeft;
    return <Badge tone={d <= 14 ? "amber" : "blue"}>{d === 0 ? "Due today" : `${d} days left`}</Badge>;
  }
  if (bonus.windows.length) return <Badge tone="amber">Bonus window open</Badge>;
  if (bonus.awaiting.length) return <Badge tone="green">Waiting to post</Badge>;
  if (bonus.milestones.some((m) => m.state === "scheduled")) return <Badge tone="gray">Later bonus pending</Badge>;
  return null;
}

export function BonusProgress({ view, detailed = false }: { view: CardView; detailed?: boolean }) {
  const { card, bonus, program } = view;
  if (!bonus.hasBonus) return null;
  const finalTarget = bonus.finalTarget;
  const pct = finalTarget > 0 ? (bonus.spent / finalTarget) * 100 : 100;
  const markers =
    finalTarget > 0
      ? bonus.milestones.filter((m) => !m.windowed && m.spend > 0 && m.spend < finalTarget).map((m) => (m.spend / finalTarget) * 100)
      : [];
  const tone = bonus.complete
    ? "green"
    : bonus.overdue.length
      ? "red"
      : bonus.active && bonus.active.daysLeft !== null && bonus.active.daysLeft <= 14
        ? "amber"
        : "brand";
  const canTrack = card.status === "active";
  const showMilestones = detailed || bonus.milestones.length > 1;
  const cumulativeOpen = bonus.milestones.filter((m) => !m.windowed && m.state !== "posted" && m.state !== "missed");
  const showBar = finalTarget > 0 && cumulativeOpen.length > 0;
  const showUpdater = canTrack && cumulativeOpen.some((m) => m.state === "active" || m.state === "upcoming" || m.state === "overdue");

  return (
    <div className="space-y-3">
      {card.status === "pending" && (
        <p className="rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-900">
          Deadlines are estimates until you&apos;re approved — mark the card approved and they&apos;ll update.
        </p>
      )}
      {showBar && card.status !== "pending" && (
        <div>
          <ProgressBar value={pct} tone={tone} markers={markers} label="Welcome bonus spend progress" />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-stone-500">
            <span>
              <span className="font-medium text-stone-800">{money(bonus.spent)}</span> of {money(finalTarget)} spent
            </span>
            {bonus.active && (
              <span>
                {money(bonus.active.remaining)} to go
                {bonus.active.deadline && (
                  <>
                    {" "}by {formatDate(bonus.active.deadline)}
                    {bonus.perDay !== null && bonus.active.daysLeft !== null && bonus.active.daysLeft > 0 && (
                      <> · about {money(Math.ceil(bonus.perDay))}/day</>
                    )}
                  </>
                )}
              </span>
            )}
          </div>
        </div>
      )}

      {showMilestones && (
        <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200">
          {bonus.milestones.map((m) => (
            <li key={m.index} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 text-sm">
              <span
                className={cx(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
                  m.state === "posted" && "bg-emerald-100 text-emerald-700",
                  m.state === "awaiting" && "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-300",
                  m.state === "active" && "bg-brand-600 text-white",
                  m.state === "overdue" && "bg-red-100 text-red-700",
                  m.state === "missed" && "bg-stone-200 text-stone-500",
                  m.state === "window" && "bg-amber-500 text-white",
                  (m.state === "upcoming" || m.state === "scheduled") && "bg-stone-100 text-stone-500"
                )}
              >
                {m.state === "posted" ? <CheckIcon size={12} /> : m.index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cx("font-medium", m.state === "missed" ? "text-stone-400 line-through" : "text-stone-900")}>
                  {programAmount(m.points, program)}
                  {m.note && <span className="font-normal text-stone-500"> · {m.note}</span>}
                </p>
                <p className="text-xs text-stone-500">{milestoneDetail(m)}</p>
              </div>
              {canTrack && m.state !== "posted" && m.state !== "missed" && (
                <div className="flex gap-1.5">
                  {(m.state === "awaiting" || detailed) && (
                    <form action={setMilestoneStatus}>
                      <input type="hidden" name="card_id" value={card.id} />
                      <input type="hidden" name="index" value={m.index} />
                      <input type="hidden" name="status" value="posted" />
                      <button className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100">
                        Mark posted
                      </button>
                    </form>
                  )}
                  {m.state === "overdue" && (
                    <form action={setMilestoneStatus}>
                      <input type="hidden" name="card_id" value={card.id} />
                      <input type="hidden" name="index" value={m.index} />
                      <input type="hidden" name="status" value="missed" />
                      <button className="rounded-md border border-stone-200 px-2 py-1 text-xs font-medium text-stone-600 hover:bg-stone-50">
                        Mark missed
                      </button>
                    </form>
                  )}
                </div>
              )}
              {detailed && (m.state === "posted" || m.state === "missed") && (
                <form action={setMilestoneStatus}>
                  <input type="hidden" name="card_id" value={card.id} />
                  <input type="hidden" name="index" value={m.index} />
                  <input type="hidden" name="status" value="pending" />
                  <button className="text-xs text-stone-400 hover:text-stone-700">Undo</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}

      {showUpdater && <SpendUpdater cardId={card.id} current={bonus.spent} action={updateSpend} />}
    </div>
  );
}
