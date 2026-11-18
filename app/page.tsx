import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CardArt } from "@/components/card-art";
import {
  AlertIcon,
  ArrowRightIcon,
  BankIcon,
  BookIcon,
  CalculatorIcon,
  CardIcon,
  CheckIcon,
  CoinsIcon,
  CompassIcon,
  GaugeIcon,
  MapleLeaf,
  ShieldIcon,
  UsersIcon,
} from "@/components/icons";
import { ButtonLink, Badge } from "@/components/ui";
import { catalogBonusValue, catalogFirstYearValue } from "@/lib/calc";
import { getCatalog, getIssuers, getPrograms } from "@/lib/data";
import { money, programAmount } from "@/lib/format";
import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

const STEPS = [
  {
    title: "Create your account",
    body: "Sign up with an email and password. No bank logins, ever — you stay in control of what you enter.",
  },
  {
    title: "Add the cards you hold",
    body: "Pick from the Canadian card catalog and the bonus, fee and spend deadlines fill in for you.",
  },
  {
    title: "Track spend and deadlines",
    body: "Your dashboard shows how much to spend, by when, and which annual fees are coming due.",
  },
  {
    title: "Choose your next card",
    body: "See which welcome bonuses you're eligible for under each bank's rules, ranked by first-year value.",
  },
];

const FEATURES = [
  {
    icon: CardIcon,
    title: "Welcome bonus tracker",
    body: "Multi-tier bonuses, minimum spend progress and the exact deadline for each tier.",
  },
  {
    icon: AlertIcon,
    title: "Deadline and fee alerts",
    body: "Know when to push spend, when points should post, and when to call before an annual fee.",
  },
  {
    icon: CompassIcon,
    title: "Eligibility checker",
    body: "Amex's once-per-card rule, TD and CIBC's 12 months, Scotiabank's 24 — applied to your history.",
  },
  {
    icon: CoinsIcon,
    title: "Points portfolio",
    body: "Balances across Aeroplan, Membership Rewards, Avion, Scene+ and more, valued in dollars.",
  },
  {
    icon: CalculatorIcon,
    title: "Redemption calculators",
    body: "Work out cents per point on a redemption and test transfers like Amex to Aeroplan.",
  },
  {
    icon: GaugeIcon,
    title: "Credit health",
    body: "Log Equifax and TransUnion scores and every hard inquiry, so you know how fast you're going.",
  },
  {
    icon: UsersIcon,
    title: "Household mode",
    body: "Track a partner's cards as player two, with separate eligibility and income checks.",
  },
  {
    icon: BankIcon,
    title: "Bank bonuses and referrals",
    body: "Chequing account bonuses and referral points tracked alongside your cards.",
  },
];

const FAQS = [
  {
    q: "Is credit card churning allowed?",
    a: "Yes. Opening a card for its welcome bonus and closing it later is legal and common in Canada. Banks set their own bonus rules, which SpendThrift shows for each card, and they can decline applications or bonuses at their discretion.",
  },
  {
    q: "Will it hurt my credit score?",
    a: "Each application adds a hard inquiry, which usually lowers your score a little for a while. If you pay in full every month and space out applications, most people's scores recover quickly. The guide explains how it works with Equifax and TransUnion.",
  },
  {
    q: "Do I need to connect my bank accounts?",
    a: "No. SpendThrift never asks for bank logins. You enter your cards, spend progress and balances yourself.",
  },
  {
    q: "How current is the card information?",
    a: "The catalog lists each card's welcome offer, fees and earn rates, with the date it was last checked. Offers change often, so always confirm the terms on the issuer's site before you apply.",
  },
  {
    q: "Can I track my partner's cards too?",
    a: "Yes. Add household members in Settings, then assign each card, inquiry and points balance to the right person.",
  },
];

export default function Home() {
  const user = getCurrentUser();
  const catalog = getCatalog();
  const programs = new Map(getPrograms().map((p) => [p.id, p]));
  const vals = new Map(getPrograms().map((p) => [p.id, p.cpp]));
  const issuers = getIssuers();
  const ranked = catalog
    .filter((c) => c.kind === "personal" && c.bonus_points > 0)
    .map((c) => ({ card: c, value: catalogFirstYearValue(c, vals), bonusValue: catalogBonusValue(c, vals) }))
    .sort((a, b) => b.value - a.value);
  const top = ranked.slice(0, 6);
  const example = catalog.find((c) => c.slug === "td-aeroplan-visa-infinite");
  const verified = catalog[0]?.verified_at;

  const heroCards = ["amex-cobalt", "td-aeroplan-visa-infinite", "amex-platinum"]
    .map((slug) => catalog.find((c) => c.slug === slug))
    .filter((c): c is NonNullable<typeof c> => !!c);

  return (
    <main className="min-h-screen bg-paper">
      <div className="px-3 pt-3 sm:px-5 sm:pt-5">
        <section className="hero-beams relative mx-auto max-w-7xl overflow-hidden rounded-[28px]">
          <SiteHeader dark />
          <div className="relative z-10 mx-auto grid grid-cols-1 max-w-6xl items-center gap-12 px-5 pb-16 pt-10 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pb-24 lg:pt-16">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-white/80">
                <MapleLeaf className="h-3.5 w-3.5 text-maple-400" />
                Built for Canadian credit cards
              </span>
              <h1 className="mt-6 text-4xl font-semibold leading-[1.05] tracking-tight text-white sm:text-6xl">
                Churn smarter.
                <br />
                <span className="text-brand-300">Earn more</span> from every card.
              </h1>
              <p className="mt-6 max-w-xl text-base leading-7 text-white/65 sm:text-lg">
                SpendThrift tracks your welcome bonuses, minimum spend deadlines, annual fees and points — and tells you which
                card you&apos;re eligible for next.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link
                  href={user ? "/dashboard" : "/signup"}
                  className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-ink transition hover:bg-white/90"
                >
                  {user ? "Go to your dashboard" : "Start tracking"} <ArrowRightIcon size={16} />
                </Link>
                <Link
                  href="/how-to-churn"
                  className="inline-flex items-center gap-2 rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  <BookIcon size={16} /> New to churning?
                </Link>
              </div>
              <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-white/10 pt-6">
                <div>
                  <dt className="text-xs text-white/50">Canadian cards</dt>
                  <dd className="mt-1 text-2xl font-semibold text-white">{catalog.length}</dd>
                </div>
                <div>
                  <dt className="text-xs text-white/50">Issuers</dt>
                  <dd className="mt-1 text-2xl font-semibold text-white">{issuers.length}</dd>
                </div>
                <div>
                  <dt className="text-xs text-white/50">Top bonus value</dt>
                  <dd className="mt-1 text-2xl font-semibold text-white">{money(top[0]?.bonusValue ?? 0)}</dd>
                </div>
              </dl>
            </div>

            <div className="relative mx-auto w-full max-w-md lg:max-w-none" aria-hidden>
              <div className="relative h-[300px] sm:h-[340px]">
                {heroCards.map((c, i) => (
                  <div
                    key={c.slug}
                    className="absolute w-[62%] transition"
                    style={{
                      left: `${4 + i * 17}%`,
                      top: `${6 + i * 12}%`,
                      transform: `rotate(${-10 + i * 7}deg)`,
                      zIndex: i,
                    }}
                  >
                    <CardArt from={c.art_from} to={c.art_to} network={c.network} size="lg" className="max-w-none shadow-2xl" />
                  </div>
                ))}
              </div>
              <div className="absolute -bottom-2 left-0 right-6 z-10 rounded-2xl border border-white/10 bg-white/95 p-4 shadow-2xl backdrop-blur sm:left-6">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-stone-900">TD Aeroplan Visa Infinite · bonus</span>
                  <Badge tone="amber">23 days left</Badge>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-brand-100">
                  <div className="h-full w-[71%] rounded-full bg-brand-600" />
                </div>
                <div className="mt-2 flex justify-between text-xs text-stone-500">
                  <span>$2,140 of $3,000 spent</span>
                  <span>$37/day to finish</span>
                </div>
                <div className="mt-3 flex items-center gap-2 rounded-lg bg-stone-50 px-3 py-2 text-xs text-stone-600">
                  <AlertIcon size={14} className="text-amber-600" />
                  Marriott Bonvoy Amex fee in 21 days — time to ask for a retention offer
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-8 px-4 py-24 sm:px-6">
        <p className="text-sm font-semibold text-brand-700">How it works</p>
        <h2 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
          From your first card to your fifth, in four steps
        </h2>
        <ol className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-2xl border border-stone-200 bg-white p-6 shadow-card">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700">
                {i + 1}
              </span>
              <h3 className="mt-4 font-semibold text-stone-900">{s.title}</h3>
              <p className="mt-2 text-sm leading-6 text-stone-600">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="features" className="scroll-mt-8 bg-white py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_2fr]">
            <div>
              <p className="text-sm font-semibold text-brand-700">Features</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
                Everything your churning spreadsheet did, minus the spreadsheet
              </h2>
              <p className="mt-4 text-stone-600">
                Deadlines calculate themselves, eligibility follows each bank&apos;s rules, and points are valued in dollars — so
                you can see what each card is actually worth to you.
              </p>
              {example && (
                <div className="mt-8 rounded-2xl border border-brand-100 bg-brand-50/60 p-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">The math, on one card</p>
                  <p className="mt-2 text-sm leading-6 text-stone-700">
                    The <strong>{example.name}</strong> has its first-year fee rebated and offers up to{" "}
                    {programAmount(example.bonus_points, programs.get(example.program_id))} — about{" "}
                    <strong>{money(catalogBonusValue(example, vals))}</strong> in flights at 2¢ a point.
                  </p>
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {FEATURES.map((f) => (
                <div key={f.title} className="rounded-2xl border border-stone-200 p-5">
                  <f.icon size={20} className="text-brand-700" />
                  <h3 className="mt-3 font-semibold text-stone-900">{f.title}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-stone-600">{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="offers" className="mx-auto max-w-6xl scroll-mt-8 px-4 py-24 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-semibold text-brand-700">Top offers right now</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">The biggest first-year values</h2>
            <p className="mt-2 text-sm text-stone-500">
              Welcome bonus value minus the first-year fee, using our default point values. Checked {formatDate(verified)}.
            </p>
          </div>
          <ButtonLink href={user ? "/explore" : "/signup"} variant="secondary">
            See all {catalog.length} cards <ArrowRightIcon size={16} />
          </ButtonLink>
        </div>
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {top.map(({ card, value }) => (
            <article key={card.slug} className="flex flex-col rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
              <div className="flex items-start gap-4">
                <CardArt from={card.art_from} to={card.art_to} network={card.network} size="sm" />
                <div className="min-w-0">
                  <h3 className="font-semibold leading-snug text-stone-900">{card.name}</h3>
                  <p className="mt-1 text-xs text-stone-500">
                    {card.annual_fee > 0 ? `${money(card.annual_fee)} annual fee` : "No annual fee"}
                    {card.first_year_waived && " · first year free"}
                  </p>
                </div>
              </div>
              <p className="mt-4 flex-1 text-sm leading-6 text-stone-600">{card.bonus_summary}</p>
              <div className="mt-4 flex items-end justify-between border-t border-stone-100 pt-4">
                <div>
                  <p className="text-xs text-stone-500">First-year value</p>
                  <p className="text-xl font-semibold text-stone-900">{money(value)}</p>
                </div>
                <Badge tone="green">{programAmount(card.bonus_points, programs.get(card.program_id))}</Badge>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="px-3 sm:px-5">
        <div className="hero-beams mx-auto max-w-7xl overflow-hidden rounded-[28px] px-6 py-16 sm:px-12">
          <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-8 md:flex-row md:items-center">
            <div className="max-w-xl">
              <p className="inline-flex items-center gap-2 text-sm font-semibold text-brand-300">
                <BookIcon size={16} /> New to churning?
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white">Learn the basics in about ten minutes</h2>
              <p className="mt-3 text-white/65">
                Our plain-English guide covers welcome bonuses, minimum spend, credit scores, each bank&apos;s rules and how to
                avoid the common mistakes.
              </p>
            </div>
            <Link
              href="/how-to-churn"
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-ink hover:bg-white/90"
            >
              Read the guide <ArrowRightIcon size={16} />
            </Link>
          </div>
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-3xl scroll-mt-8 px-4 py-24 sm:px-6">
        <p className="text-center text-sm font-semibold text-brand-700">FAQ</p>
        <h2 className="mt-2 text-center text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">Common questions</h2>
        <div className="mt-10 divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white">
          {FAQS.map((f) => (
            <details key={f.q} className="group px-6 py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-stone-900">
                {f.q}
                <span className="text-stone-400 transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-sm leading-6 text-stone-600">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <div className="flex flex-col items-center rounded-[28px] border border-stone-200 bg-white px-6 py-14 text-center shadow-card">
          <ShieldIcon size={28} className="text-brand-600" />
          <h2 className="mt-4 text-3xl font-semibold tracking-tight text-stone-900">Never miss a bonus deadline again</h2>
          <p className="mt-3 max-w-xl text-stone-600">
            Add your cards in a few minutes and let SpendThrift keep track of the dates, the spend and the rules.
          </p>
          <ul className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-stone-600">
            {["No bank logins", "Canadian cards only", "Your data stays yours"].map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5">
                <CheckIcon size={16} className="text-brand-600" /> {t}
              </li>
            ))}
          </ul>
          <ButtonLink href={user ? "/dashboard" : "/signup"} size="lg" className="mt-8 rounded-full">
            {user ? "Open your dashboard" : "Create your account"} <ArrowRightIcon size={16} />
          </ButtonLink>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
