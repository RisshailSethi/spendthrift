import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ArrowRightIcon, CheckIcon, InfoIcon, MapleLeaf } from "@/components/icons";
import { ButtonLink } from "@/components/ui";
import { catalogBonusValue } from "@/lib/calc";
import { getCatalog, getIssuers, getPrograms } from "@/lib/data";
import { money, number } from "@/lib/format";
import type { Issuer } from "@/lib/types";

export const metadata: Metadata = {
  title: "How to churn credit cards in Canada",
  description:
    "A plain-English beginner's guide to credit card churning in Canada: welcome bonuses, minimum spend, credit scores, bank rules and redeeming points.",
};

export const dynamic = "force-dynamic";

const TOC = [
  { id: "what-is-churning", label: "What is churning?" },
  { id: "is-it-for-you", label: "Is it right for you?" },
  { id: "glossary", label: "Key terms" },
  { id: "credit-score", label: "Your credit score" },
  { id: "the-cycle", label: "The churning cycle" },
  { id: "bank-rules", label: "Canadian bank rules" },
  { id: "minimum-spend", label: "Meeting minimum spend" },
  { id: "redeeming", label: "Using your points" },
  { id: "mistakes", label: "Mistakes to avoid" },
  { id: "first-year", label: "A sample first year" },
  { id: "questions", label: "Common questions" },
];

const GLOSSARY: [string, string][] = [
  ["Welcome bonus", "The points or cash a card gives you for opening it and meeting its conditions. Also called a sign-up bonus."],
  ["Minimum spend", "How much you must charge to the card within a set time (usually 3 months) to earn the bonus. Bonuses are often split into tiers."],
  ["Annual fee (AF)", "The yearly cost of the card. Many Canadian cards rebate or waive it for the first year."],
  ["Hard inquiry", "A record on your credit report each time a lender checks your credit for an application."],
  ["Product switch", "Changing a card to another card from the same bank — often to a no-fee version — without closing the account."],
  ["Retention offer", "Points or a fee credit a bank may offer when you call to cancel. It never hurts to ask."],
  ["Waiting period", "The time a bank makes you wait after holding a card before you can earn its bonus again (sometimes called a cooldown)."],
  ["Cents per point (cpp)", "What a point is worth when you redeem it. 60,000 points used for a $1,200 flight is 2¢ per point."],
  ["Transfer partners", "Airline and hotel programs you can move bank points into, such as Amex points to Aeroplan."],
  ["Visa Infinite / World Elite", "Premium card tiers with income minimums: usually $60k personal or $100k household (Visa Infinite) and $80k / $150k (World Elite)."],
  ["P2 (player two)", "A partner who also opens cards, so your household earns twice the bonuses."],
];

function waitLabel(issuer: Issuer) {
  if (issuer.rule_scope === "lifetime") return "Once per card";
  if (issuer.rule_scope === "none") return issuer.rule_months ? `No fixed rule (~${issuer.rule_months} mo)` : "No fixed rule";
  return `${issuer.rule_months} months${issuer.rule_scope === "family" ? " per card family" : issuer.rule_scope === "issuer" ? " for any card" : ""}`;
}

export default function HowToChurnPage() {
  const issuers = getIssuers().filter((i) => ["amex", "td", "cibc", "rbc", "bmo", "scotia", "nbc", "mbna", "tangerine"].includes(i.id));
  const catalog = getCatalog();
  const vals = new Map(getPrograms().map((p) => [p.id, p.cpp]));
  const td = catalog.find((c) => c.slug === "td-aeroplan-visa-infinite");
  const cobalt = catalog.find((c) => c.slug === "amex-cobalt");
  const platinum = catalog.find((c) => c.slug === "amex-platinum");

  return (
    <main className="bg-paper">
      <SiteHeader />

      <div className="border-b border-stone-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700">
            <MapleLeaf className="h-4 w-4 text-maple-500" /> Beginner&apos;s guide · Canada
          </p>
          <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight text-stone-900 sm:text-5xl">
            How to churn credit cards in Canada
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-stone-600">
            Churning means opening credit cards for their welcome bonuses, using them responsibly, and moving on before the fees
            outweigh the value. Done carefully, it can cover flights, hotels or groceries every year. This guide assumes you know
            nothing about it.
          </p>
          <div className="mt-6 flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200 sm:max-w-2xl">
            <InfoIcon size={18} className="mt-0.5 shrink-0" />
            <p>
              This is general education, not financial advice. Only churn if you pay your balance in full every month — interest
              charges of about 20% wipe out any rewards.
            </p>
          </div>
        </div>
      </div>

      <div className="mx-auto grid grid-cols-1 max-w-6xl gap-12 px-4 py-12 sm:px-6 lg:grid-cols-[220px_1fr]">
        <aside className="hidden lg:block">
          <nav className="sticky top-8">
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">On this page</p>
            <ol className="mt-3 space-y-1 border-l border-stone-200 text-sm">
              {TOC.map((t) => (
                <li key={t.id}>
                  <a href={`#${t.id}`} className="-ml-px block border-l border-transparent py-1 pl-4 text-stone-600 hover:border-brand-600 hover:text-stone-900">
                    {t.label}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        <article className="prose-guide min-w-0 max-w-3xl">
          <h2 id="what-is-churning" className="!mt-0">What is credit card churning?</h2>
          <p>
            Canadian banks compete for new customers by giving away large welcome bonuses — often worth $500 to $2,000 in travel.
            To earn one, you open the card and spend a set amount in the first few months. Churners do this on purpose, a few
            cards a year, and close or downgrade each card before its annual fee stops being worth paying.
          </p>
          {td && (
            <p>
              For example, the <strong>{td.name}</strong> currently rebates its {money(td.annual_fee)} first-year fee and offers up
              to <strong>{number(td.bonus_points)} Aeroplan points</strong>. At 2¢ a point, that&apos;s about{" "}
              <strong>{money(catalogBonusValue(td, vals))}</strong> in flights for spending you were going to do anyway.
            </p>
          )}
          <p>
            It works because banks expect most people to keep the card for years. Churners keep the bonus, pay no interest, and
            only keep a card if its ongoing value beats its fee.
          </p>

          <h2 id="is-it-for-you">Is churning right for you?</h2>
          <p>Churning works best if all of these are true:</p>
          <ul className="!list-none !pl-0">
            {[
              "You pay every card in full, every month, and you're confident you always will.",
              "Your credit score is in good shape (roughly 700 or higher).",
              "You're not applying for a mortgage, car loan or line of credit in the next 6–12 months.",
              "Your normal spending can reach a few thousand dollars over three months.",
              "You're organised enough to track deadlines — or you'll let SpendThrift do it.",
            ].map((item) => (
              <li key={item} className="flex gap-3">
                <CheckIcon size={18} className="mt-1 shrink-0 text-brand-600" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <p>
            If you carry a balance, pause here. Pay it down first — no welcome bonus is worth 20% interest.
          </p>

          <h2 id="glossary">Key terms</h2>
          <dl className="mt-6 divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white">
            {GLOSSARY.map(([term, def]) => (
              <div key={term} className="grid grid-cols-1 gap-1 px-5 py-4 sm:grid-cols-[200px_1fr] sm:gap-6">
                <dt className="font-semibold text-stone-900">{term}</dt>
                <dd className="text-sm leading-6 text-stone-600">{def}</dd>
              </div>
            ))}
          </dl>

          <h2 id="credit-score">How churning affects your credit score</h2>
          <p>
            Canada has two credit bureaus: <strong>Equifax</strong> and <strong>TransUnion</strong>. Each bank checks one or both
            when you apply. Here&apos;s what moves your score:
          </p>
          <ul>
            <li>
              <strong>Hard inquiries.</strong> Each application adds one. Expect a small dip that fades over the following months.
              Inquiries stay on your report for about three years, but their effect is mostly gone within a year.
            </li>
            <li>
              <strong>Utilisation.</strong> New cards add to your total credit limit, which lowers the share of credit you use. That
              usually helps your score.
            </li>
            <li>
              <strong>Account age.</strong> New accounts lower your average age. Keep your oldest card open — downgrade it to a
              no-fee card instead of closing it.
            </li>
            <li>
              <strong>Payment history.</strong> The biggest factor of all. Set up automatic full-balance payments on every card.
            </li>
          </ul>
          <p>
            You can check both scores for free through apps like Borrowell (Equifax) and Credit Karma (TransUnion), or through many
            banks&apos; apps. Log them in SpendThrift each month to watch the trend.
          </p>

          <h2 id="the-cycle">The churning cycle, step by step</h2>
          <ol>
            <li>
              <strong>Pick a card</strong> with a strong bonus you&apos;re eligible for and a minimum spend you can reach with
              normal spending.
            </li>
            <li>
              <strong>Apply</strong> and log the application and hard inquiry.
            </li>
            <li>
              <strong>Meet the minimum spend</strong> before the deadline. Put all your everyday spending on the new card until you
              hit it.
            </li>
            <li>
              <strong>Watch for the bonus to post</strong> — usually within one or two statements of meeting the spend.
            </li>
            <li>
              <strong>Use or save the points</strong>, ideally for travel where they&apos;re worth the most.
            </li>
            <li>
              <strong>Decide before the annual fee</strong> posts on your anniversary: keep it, ask for a retention offer,
              downgrade to a no-fee card, or cancel. Most banks refund the fee if you cancel shortly after it posts — check the
              terms.
            </li>
            <li>
              <strong>Wait out the bank&apos;s waiting period</strong>, then the bonus can be yours again.
            </li>
          </ol>
          <p>
            Most churners space applications about three months apart. Opening several cards at once makes minimum spend harder and
            can get you declined.
          </p>

          <h2 id="bank-rules">Canadian bank rules</h2>
          <p>
            Every issuer limits how often you can earn the same bonus. These are the typical rules — the exact wording is in each
            offer&apos;s fine print, and SpendThrift applies them to your history automatically.
          </p>
          <div className="mt-6 overflow-x-auto rounded-2xl border border-stone-200 bg-white">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-stone-50">
                <tr>
                  <th className="table-head">Bank</th>
                  <th className="table-head">Typical rule</th>
                  <th className="table-head">Wait</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {issuers.map((i) => (
                  <tr key={i.id} className="align-top">
                    <td className="table-cell whitespace-nowrap font-medium text-stone-900">{i.name}</td>
                    <td className="table-cell leading-6">{i.rule_summary}</td>
                    <td className="table-cell whitespace-nowrap">{waitLabel(i)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            <strong>Aeroplan has its own rule too.</strong> Aeroplan limits welcome bonuses to one card per tier (for example, one
            Visa Infinite-level Aeroplan card) across TD, CIBC and Amex. Space Aeroplan cards about 12 months apart.
          </p>

          <h2 id="minimum-spend">Meeting minimum spend without overspending</h2>
          <p>The goal is to move spending you already do onto the new card — never to buy things just for points.</p>
          <ul>
            <li>Time applications for months with planned big purchases: travel, car repairs, furniture, tuition or insurance renewals.</li>
            <li>Put every everyday expense on the new card until you hit the target: groceries, gas, phone, internet, streaming.</li>
            <li>Pay bills that accept credit cards with no fee, like phone plans, utilities and many insurance policies.</li>
            <li>Prepay predictable expenses where it&apos;s free to do so, such as a phone bill or a transit pass.</li>
            <li>Only buy gift cards for stores where you already shop, and check the card&apos;s terms first.</li>
            <li>Pay the balance in full each month — the bonus is calculated on purchases, not on what you owe.</li>
          </ul>
          <p>
            SpendThrift shows how much you have left and the daily pace you need, so you never miss a deadline by a few dollars.
          </p>

          <h2 id="redeeming">Getting the most from your points</h2>
          <p>
            Points aren&apos;t all worth the same. <strong>Fixed-value</strong> programs (Scene+, BMO Rewards, CIBC Aventura, TD
            Rewards) are worth a set amount toward travel. <strong>Flexible</strong> programs (Amex Membership Rewards, RBC Avion)
            can transfer to airlines, where they can be worth much more.
          </p>
          <p>To compare redemptions, work out the cents per point (cpp):</p>
          <div className="mt-4 rounded-2xl border border-stone-200 bg-white p-5 text-sm text-stone-700">
            <p className="font-mono text-stone-900">(cash price − taxes and fees) ÷ points × 100 = cents per point</p>
            <p className="mt-2 leading-6">
              Example: a flight costs $650 in cash, or 25,000 Aeroplan points plus $80 in taxes. ($650 − $80) ÷ 25,000 × 100 ={" "}
              <strong>2.28¢ per point</strong> — a good deal, since Aeroplan points are typically valued around 2¢.
            </p>
          </div>
          <p>
            Use the redemption calculator in SpendThrift to compare options, and the transfer calculator to see what Amex or Avion
            points become in each partner program.
          </p>

          <h2 id="mistakes">Mistakes to avoid</h2>
          <ul>
            <li><strong>Missing the minimum spend deadline</strong> by a few days. Most banks won&apos;t give you a second chance.</li>
            <li><strong>Carrying a balance.</strong> One month of interest can cancel a whole bonus.</li>
            <li><strong>Applying too fast.</strong> Several applications in a few weeks can get you declined and drop your score.</li>
            <li><strong>Forgetting annual fee dates</strong> and paying a fee you didn&apos;t mean to.</li>
            <li><strong>Closing your oldest card.</strong> Downgrade it to a no-fee card to keep your credit history.</li>
            <li><strong>Re-applying too soon</strong> and missing the bonus because of a bank&apos;s waiting period.</li>
            <li><strong>Missing income requirements.</strong> Visa Infinite and World Elite cards have minimum incomes.</li>
            <li><strong>Leaving points sitting unused</strong> for years while programs devalue them.</li>
          </ul>

          <h2 id="first-year">A sample first year</h2>
          <p>Here&apos;s one way a beginner might pace their first year. Your own plan should fit your spending and goals.</p>
          <ol>
            <li>
              <strong>Month 1:</strong> a first-year-free card like the {td?.name ?? "TD Aeroplan Visa Infinite"} — no fee risk while
              you learn the routine.
            </li>
            <li>
              <strong>Month 4:</strong> an everyday earner like the {cobalt?.name ?? "Amex Cobalt"} for groceries and dining, which
              pays its bonus monthly.
            </li>
            <li>
              <strong>Month 7:</strong> a bigger bonus, such as the {platinum?.name ?? "Amex Platinum"}, timed with a large planned
              expense.
            </li>
            <li>
              <strong>Month 11:</strong> review the first card before its fee. Keep it, take a retention offer, or downgrade.
            </li>
          </ol>

          <h2 id="questions">Common questions</h2>
          <h3>Are credit card rewards taxable in Canada?</h3>
          <p>
            Generally, rewards on personal spending aren&apos;t treated as income. Business cards and referral bonuses can be
            different, so check with a tax professional if that applies to you.
          </p>
          <h3>Can my partner and I both churn?</h3>
          <p>
            Yes, and it roughly doubles the bonuses a household can earn. You can also refer each other for extra points on many
            cards. SpendThrift tracks each person separately.
          </p>
          <h3>What if I&apos;m declined?</h3>
          <p>
            Log the denial, wait a few months, and consider calling the bank&apos;s reconsideration line. A decline still counts as
            a hard inquiry, so don&apos;t re-apply right away.
          </p>

          <div className="mt-14 rounded-2xl bg-ink p-8 text-white">
            <h2 className="!mt-0 !text-white">Ready to start?</h2>
            <p className="!text-white/70">
              Create an account, add the cards you already have, and SpendThrift will tell you what you&apos;re eligible for next.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <ButtonLink href="/signup" className="rounded-full !bg-white !text-ink hover:!bg-white/90">
                Create your account <ArrowRightIcon size={16} />
              </ButtonLink>
              <Link href="/#offers" className="inline-flex items-center rounded-full border border-white/25 px-4 py-2 text-sm font-medium !text-white !no-underline hover:bg-white/10">
                See top offers
              </Link>
            </div>
          </div>
        </article>
      </div>

      <SiteFooter />
    </main>
  );
}
