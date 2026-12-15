# SpendThrift

**Live site: https://risshailsethi.github.io/spendthrift/**

A credit card churning tracker for **Canadian** credit cards. It replaces the usual churning
spreadsheet with a website: welcome bonus tracking, spend deadlines, annual fee reminders,
bonus eligibility under each bank's rules, points valuations, calculators and credit health.

There's no sign-up and no server: everything a visitor enters is saved in their own browser
(localStorage). Settings has backup/restore to a JSON file, and "Explore with demo data" loads
a sample household so anyone can try every feature.

## Run it locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. Run the unit tests (Vitest) with `npm test`; the deploy workflow
runs them before every build.

## Deploying

Every push to `main` runs `.github/workflows/deploy.yml`, which builds a static export
(`next build` with `output: "export"` and `BASE_PATH=/spendthrift`) and publishes the `out/`
folder to GitHub Pages.

## What's in it

| Area | Route | What it does |
| --- | --- | --- |
| Landing | `/` | How it works, features, top offers from the catalog, FAQ |
| Guide | `/how-to-churn` | Beginner's guide to churning in Canada, including a bank-rules table |
| Dashboard | `/dashboard` | Action items with "Add to calendar" links (spend deadlines, fees, bonuses posting, re-eligibility, bank bonuses), bonuses in progress, best card per category, upcoming fees, next-card plan, credit snapshot |
| My cards | `/cards` | Open / applied / planned / closed / denied cards, multi-tier bonus progress, quick spend updates |
| Card detail | `/cards/view?id=…` | Bonus milestones, spend history with CSV import, retention offers and product switches, timeline, fees paid vs. value, issuer rule, full edit form, approve / close / delete |
| Explore | `/explore` | Next-card plan, 59-card Canadian catalog with filters, first-year value ranking and per-person eligibility |
| Points | `/points` | Balances and history, portfolio value chart, transfer-partner estimates, editable cents-per-point valuations |
| Calculators | `/tools` | Redemption (cents per point, best option), transfer calculator with break-even bonus, redemption log |
| Credit health | `/credit` | Equifax / TransUnion score chart, hard inquiries, credit limit by bank, denials |
| Bank bonuses | `/bank-bonuses` | Chequing/savings bonuses: requirements, deadlines, keep-open dates |
| Referrals | `/referrals` | Referral points log and per-card totals for the year |
| Settings | `/settings` | Name, household members (P2) with incomes and monthly spend, backup/restore, calendar export (.ics), demo data, erase |

These cover the reference spreadsheets: Credit Cards / Current Inventory / Canceled Cards /
Potential Cards → **My cards**; Anti-Churning rules → **eligibility**; Inquiries, Denials,
Credit Score, Banks → **Credit health**; Reward Balances, Point Values, Transfer Ratios,
Transferable Estimate → **Points**; Redemption Calculator / Tracker, Transfer Calculator →
**Calculators**; Bank Account Bonuses → **Bank bonuses**; Referrals → **Referrals**;
Players & Totals → **household players** and dashboard totals; AllCards list → **Explore**.

## How it's built

- Next.js 14 (App Router, static export) + TypeScript + Tailwind CSS
- Reference data (cards, issuers, programs, transfer partners) is bundled into the site
- Each visitor's data lives in their browser's localStorage

```
lib/seed/cards.ts      Canadian card catalog (offers, tiers, earn rates, perks, income rules)
lib/seed/reference.ts  Rewards programs + valuations, transfer partners, issuer bonus rules
lib/store.ts           Browser storage (load, save, backup format)
lib/data.ts            Read helpers over the catalog and the stored data
lib/calc.ts            Spend totals, bonus milestones, annual fees, eligibility, velocity, best card per category
lib/planner.ts         Next-card planner
lib/csv.ts             Statement CSV parsing for spend import
lib/ics.ts             Calendar (.ics) reminders
lib/alerts.ts          Dashboard action items
lib/demo.ts            Sample household for "Explore with demo data"
app/(app)/*            App pages: page.tsx (static shell) + view.tsx (client) + actions.ts (writes)
tests/                 Vitest unit tests and fixtures (frozen v1 data for migration tests)
```

Everything in `lib/calc.ts`, `lib/planner.ts`, `lib/csv.ts` and `lib/ics.ts` is pure: callers
pass the data in, nothing reads the store, so it's all unit-testable.

### Stored data (schema version 2)

`lib/store.ts` keeps one `AppData` object under the localStorage key `spendthrift:v1` (the key
predates versioning; the version lives in the data). Backups are the same JSON.

- `players[]`: `name`, `income` and optional `monthly_spend` (used by the planner).
- `cards[]`: one per card account. `catalog_slug` is the current product.
  - `retention_offers[]`: `{ date, offer, accepted }`.
  - `product_changes[]`: `{ date, from_slug, to_slug }`, oldest first. A switch keeps the
    account's `approved_date` and moves `catalog_slug`, name, program and fee to the new card.
- `spend[]`: `SpendEntry { id, user_card_id, date, amount, note, source: "manual" | "csv" }`.
  A card's spend is the sum of its entries. Cumulative bonus tiers count every entry; timed
  windows (`opens`/`from`) only count entries dated inside the window.
- `inquiries`, `scores`, `balances`, `valuations`, `redemptions`, `referrals`, `bankBonuses`.

`normalize()` reads any version from 1 up, so old backups keep restoring. Version 1 → 2
turns each card's `spend_progress` number into one "opening balance" entry dated on approval
(the applied or created date if there's none) and appends the old free-text
`retention_offers` / `product_change` values to the card's notes. If you change the schema
again, bump `DATA_VERSION`, add a `migrateV2` step that runs after `migrateV1`, and add a
frozen fixture plus a test in `tests/migration.test.ts`.

### Bonus rules (eligibility)

Issuer rules live in `ISSUERS` in `lib/seed/reference.ts`:

| Field | Meaning |
| --- | --- |
| `scope` | What counts as "the same card": `card`, `family`, `issuer`, `lifetime` (once ever) or `none` (no published rule; only a caution). A card can override it with `scope`/`months` in `cards.ts`. |
| `months` | Waiting period in months (`null` = none). |
| `clock_starts` | Which date of the most recent matching card starts the wait: `approval`, `closure`, `bonus_received` (falls back to approval when unknown) or `latest_of_any` of the three. |
| `counts_product_switch` | `true`: switching into a card counts as opening it and switching away counts as closing it, on the switch date. `false`: switches are ignored, except that holding a card now (or closing the account while it was that card) still counts. |
| `household_scope` | Whether the rule covers the whole household. Recorded for now; the checks don't use it yet. |
| `source_url`, `last_verified` | Where the rule comes from and when it was last checked (YYYY-MM-DD). |
| `confidence` | `confirmed` (in the issuer's terms), `reported` (members' data points) or `unverified`. Shown with the source link in each card's eligibility explanation. |

Every issuer currently has `latest_of_any`, `counts_product_switch: false`,
`household_scope: false`, no source and `unverified`, which matches how eligibility worked
before these fields existed.

`VELOCITY_RULES` (same file) lists application-velocity limits:
`{ id, issuer_id | "all", window_months, max_applications, message }`. A rule triggers once
`max_applications` or more cards from that issuer were applied for or approved inside the
window, counting hard inquiries that aren't linked to a card when the lender name matches the
issuer. `message` can use `{count}`, `{issuer}` and `{months}`. It shows as a caution in
Explore and blocks that month in the planner. BMO's "more than two in 12 months" is the only
entry.

**Maintaining rules:** when you confirm a rule, edit its issuer entry: set the fields that
changed, `source_url`, `last_verified` (today) and `confidence`. Run `npm test`; if you
change how a rule is applied rather than its values, add a case to
`tests/eligibility.test.ts`. Pushing to `main` redeploys.

### Next-card planner

`planNextCards()` (dashboard and the top of Explore) considers personal cards with a bonus
that are eligible today or become eligible within 6 months, skips income misses, and adds
them greedily by first-year value over the next 12 months. Each card goes in the first month
where its minimum-spend schedule (each cumulative tier spread over its own months) fits the
player's monthly spend minus what's already committed: remaining spend on bonuses in
progress, pending applications and planned cards. Velocity rules are checked against real
applications plus earlier picks. Each pick and the highest-value cards left out explain why.
Without a monthly spend it shows today's top three eligible cards and asks for one.

### Updating card offers

Offers change constantly. Edit `lib/seed/cards.ts` (and `CATALOG_VERIFIED_AT`) and push —
the site rebuilds automatically. Visitors' own cards aren't touched. Welcome offers were
compiled on Nov 9–12, 2026 from issuer offer pages and Canadian comparison sites; a few tier
splits are approximate and say so in their notes. Always confirm terms with the issuer.

Bonus tiers use cumulative spend by a deadline. Timed windows ("spend $500 in your 13th
month", "posts after your first anniversary") set `from` (days after approval) and treat
`spend` as the amount inside the window (1 = any purchase, 0 = automatic).

## Notes

- Data doesn't sync between devices or browsers; use Settings → Download backup / Restore.
- Clearing site data in the browser erases it, so keep a backup.
- Nothing here is financial advice.
