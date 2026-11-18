# SpendThrift

A credit card churning tracker for **Canadian** credit cards. It replaces the usual churning
spreadsheet with a website: welcome bonus tracking, spend deadlines, annual fee reminders,
bonus eligibility under each bank's rules, points valuations, calculators and credit health.

## Run it

Requires **Node 22.13 or newer** (uses Node's built-in SQLite — no database server needed).

```bash
npm install
npm run dev
```

Open http://localhost:3000. The database is created automatically at `data/spendthrift.db`
on first start, and the Canadian card catalog is loaded into it.

### Demo data

```bash
npm run demo
```

Creates (or resets) a demo account with sample cards, points, scores and bank bonuses so you
can see every page populated. The login is printed by the script and listed at the top of
`scripts/seed-demo.mjs`. Run `npm run dev` once before this so the database exists.

## What's in it

| Area | Route | What it does |
| --- | --- | --- |
| Landing | `/` | How it works, features, live top offers from the catalog, FAQ, sign up / log in |
| Guide | `/how-to-churn` | Beginner's guide to churning in Canada, incl. a bank-rules table from the database |
| Dashboard | `/dashboard` | Action items (spend deadlines, fees, bonuses posting, re-eligibility, bank bonuses), bonuses in progress, best card per category, upcoming fees, next-card ideas, credit snapshot |
| My cards | `/cards` | Open / applied / planned / closed / denied cards, multi-tier bonus progress, quick spend updates |
| Card detail | `/cards/[id]` | Bonus milestones, timeline, fees paid vs. value, issuer rule, full edit form, approve / close / delete |
| Explore | `/explore` | 59-card Canadian catalog with filters, first-year value ranking and per-person eligibility |
| Points | `/points` | Balances and history, portfolio value chart, transfer-partner estimates, editable cents-per-point valuations |
| Calculators | `/tools` | Redemption (cents per point, best option), transfer calculator with break-even bonus, redemption log |
| Credit health | `/credit` | Equifax / TransUnion score chart, hard inquiries, credit limit by bank, denials |
| Bank bonuses | `/bank-bonuses` | Chequing/savings bonuses: requirements, deadlines, keep-open dates |
| Referrals | `/referrals` | Referral points log and per-card totals for the year |
| Settings | `/settings` | Profile, password, household members (P2) with incomes, JSON export, account deletion |

These cover the reference spreadsheets: Credit Cards / Current Inventory / Canceled Cards /
Potential Cards → **My cards**; Anti-Churning rules → **eligibility**; Inquiries, Denials,
Credit Score, Banks → **Credit health**; Reward Balances, Point Values, Transfer Ratios,
Transferable Estimate → **Points**; Redemption Calculator / Tracker, Transfer Calculator →
**Calculators**; Bank Account Bonuses → **Bank bonuses**; Referrals → **Referrals**;
Players & Totals → **household players** and dashboard totals; AllCards list → **Explore**.

## How it's built

- Next.js 14 (App Router, server actions) + TypeScript + Tailwind CSS
- SQLite via `node:sqlite`, one file in `data/` (git-ignored)
- Email/password auth: scrypt-hashed passwords, hashed session tokens in an httpOnly cookie

```
lib/seed/cards.ts      Canadian card catalog (offers, tiers, earn rates, perks, income rules)
lib/seed/reference.ts  Rewards programs + valuations, transfer partners, issuer bonus rules
lib/db.ts              Schema, migrations, and catalog seeding (bump SEED_VERSION after edits)
lib/calc.ts            Bonus milestones, annual fees, eligibility, best card per category
lib/alerts.ts          Dashboard action items
app/(app)/*            Signed-in pages, each with its own actions.ts for writes
```

### Updating card offers

Offers change constantly. Edit `lib/seed/cards.ts` (and `CATALOG_VERIFIED_AT`), then bump
`SEED_VERSION` in `lib/db.ts`. The catalog is upserted on the next request; users' own cards
are not touched. Welcome offers were compiled on Nov 9–12, 2026 from issuer offer pages and
Canadian comparison sites — a few tier splits are approximate and say so in their notes.
Always confirm terms with the issuer before applying.

Bonus tiers use cumulative spend by a deadline. Timed windows ("spend $500 in your 13th
month", "posts after your first anniversary") set `from` (days after approval) and treat
`spend` as the amount inside the window (1 = any purchase, 0 = automatic).

## Notes

- The earlier Supabase + Plaid scaffold is kept as a local backup in `archive/` (not committed).
  `.env.local` still holds those keys; nothing reads them now.
- To start over with an empty database, stop the server and delete `data/spendthrift.db*`.
- SQLite on local disk suits running this yourself. For hosting with multiple users,
  move `lib/db.ts` / `lib/data.ts` to a hosted database (e.g. Postgres) and run it behind HTTPS.
- Nothing here is financial advice.
