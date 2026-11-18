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

Open http://localhost:3000.

## Deploying

Every push to `main` runs `.github/workflows/deploy.yml`, which builds a static export
(`next build` with `output: "export"` and `BASE_PATH=/spendthrift`) and publishes the `out/`
folder to GitHub Pages.

## What's in it

| Area | Route | What it does |
| --- | --- | --- |
| Landing | `/` | How it works, features, top offers from the catalog, FAQ |
| Guide | `/how-to-churn` | Beginner's guide to churning in Canada, including a bank-rules table |
| Dashboard | `/dashboard` | Action items (spend deadlines, fees, bonuses posting, re-eligibility, bank bonuses), bonuses in progress, best card per category, upcoming fees, next-card ideas, credit snapshot |
| My cards | `/cards` | Open / applied / planned / closed / denied cards, multi-tier bonus progress, quick spend updates |
| Card detail | `/cards/view?id=…` | Bonus milestones, timeline, fees paid vs. value, issuer rule, full edit form, approve / close / delete |
| Explore | `/explore` | 59-card Canadian catalog with filters, first-year value ranking and per-person eligibility |
| Points | `/points` | Balances and history, portfolio value chart, transfer-partner estimates, editable cents-per-point valuations |
| Calculators | `/tools` | Redemption (cents per point, best option), transfer calculator with break-even bonus, redemption log |
| Credit health | `/credit` | Equifax / TransUnion score chart, hard inquiries, credit limit by bank, denials |
| Bank bonuses | `/bank-bonuses` | Chequing/savings bonuses: requirements, deadlines, keep-open dates |
| Referrals | `/referrals` | Referral points log and per-card totals for the year |
| Settings | `/settings` | Name, household members (P2) with incomes, backup/restore, demo data, erase |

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
lib/calc.ts            Bonus milestones, annual fees, eligibility, best card per category
lib/alerts.ts          Dashboard action items
lib/demo.ts            Sample household for "Explore with demo data"
app/(app)/*            App pages: page.tsx (static shell) + view.tsx (client) + actions.ts (writes)
```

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
