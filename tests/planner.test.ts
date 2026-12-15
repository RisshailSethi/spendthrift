import { describe, expect, it } from "vitest";
import { planNextCards, spendSchedule } from "@/lib/planner";
import type { CatalogCard, UserCard } from "@/lib/types";
import { TODAY, catalogCard, catalogMap, entry, issuer, player, userCard } from "./helpers";

const vals = new Map([["cash", 1]]);
const issuers = new Map([["bank", issuer()]]);

function plan(cards: CatalogCard[], monthly: number | null, playerCards: UserCard[] = [], spend = [] as ReturnType<typeof entry>[]) {
  return planNextCards({
    player: player({ monthly_spend: monthly }),
    playerCards,
    inquiries: [],
    spend,
    catalog: catalogMap(...cards),
    issuers,
    vals,
    householdIncome: null,
    today: TODAY,
    velocityRules: [],
  });
}

describe("spendSchedule", () => {
  it("spreads each cumulative tier over its own months", () => {
    const cc = catalogCard({
      slug: "x",
      bonus_tiers: [
        { points: 1, spend: 3000, days: 91 },
        { points: 1, spend: 6000, days: 365 },
        { points: 1, spend: 500, days: 395, from: 365 },
      ],
    });
    const s = spendSchedule(cc);
    expect(s).toHaveLength(12);
    expect(s[0]).toBeCloseTo(1000);
    expect(s[3]).toBeCloseTo(3000 / 9);
  });
});

describe("planner", () => {
  const big = catalogCard({ slug: "big", bonus_points: 100000, bonus_tiers: [{ points: 100000, spend: 6000, days: 91 }] });
  const mid = catalogCard({ slug: "mid", bonus_points: 60000, bonus_tiers: [{ points: 60000, spend: 3000, days: 91 }] });

  it("falls back to the ranking without monthly spend", () => {
    const p = plan([big, mid], null);
    expect(p.mode).toBe("ranking");
    expect(p.picks.map((x) => x.card.slug)).toEqual(["big", "mid"]);
  });

  it("only adds a card if its minimum spend fits the monthly capacity", () => {
    const p = plan([big, mid], 1500);
    expect(p.picks.map((x) => x.card.slug)).toEqual(["mid", "mid"].slice(0, 1));
    expect(p.picks[0].applyOn).toBe(TODAY);
    const skip = p.skipped.find((s) => s.card.slug === "big");
    expect(skip?.reason).toBe("capacity");
  });

  it("sequences cards so they don't overlap beyond capacity", () => {
    const p = plan([big, mid], 2000);
    // big needs $2,000/month for 3 months, so mid has to wait until it's done.
    expect(p.picks.map((x) => x.card.slug)).toEqual(["big", "mid"]);
    expect(p.picks[1].applyOn).toBe("2027-03-15");
  });

  it("subtracts spend already committed to bonuses in progress", () => {
    const active = userCard({
      catalog_slug: null,
      approved_date: "2026-12-01",
      milestones: [{ points: 1, spend: 3000, deadline: "2027-03-01", status: "pending" }],
    });
    // $3,000 still to spend over ~3 months = ~$1,000/month committed.
    const p = plan([mid], 1500, [active]);
    expect(p.committed[0]).toBeGreaterThan(900);
    expect(p.picks[0].applyOn > TODAY).toBe(true);
    const logged = plan([mid], 1500, [active], [entry(active.id, "2026-12-10", 3000)]);
    expect(logged.picks[0].applyOn).toBe(TODAY);
  });

  it("includes cards that become eligible within six months", () => {
    const past = userCard({ catalog_slug: "mid", status: "closed", approved_date: "2025-12-01", closed_date: "2026-03-01" });
    const p = plan([mid], 5000, [past]);
    expect(p.picks[0].applyOn).toBe("2027-03-01");
    const tooFar = userCard({ catalog_slug: "mid", status: "closed", approved_date: "2026-11-01", closed_date: "2026-11-01" });
    const q = plan([mid], 5000, [tooFar]);
    expect(q.picks).toHaveLength(0);
    expect(q.skipped[0].reason).toBe("ineligible");
  });

  it("respects velocity rules across its own picks", () => {
    const a = catalogCard({ slug: "a", bonus_tiers: [{ points: 90000, spend: 100, days: 91 }], bonus_points: 90000 });
    const b = catalogCard({ slug: "b", bonus_tiers: [{ points: 80000, spend: 100, days: 91 }], bonus_points: 80000 });
    const p = planNextCards({
      player: player({ monthly_spend: 5000 }),
      playerCards: [],
      inquiries: [],
      spend: [],
      catalog: catalogMap(a, b),
      issuers,
      vals,
      householdIncome: null,
      today: TODAY,
      velocityRules: [{ id: "v", issuer_id: "bank", window_months: 12, max_applications: 1, message: "too many" }],
    });
    expect(p.picks.map((x) => x.card.slug)).toEqual(["a"]);
    expect(p.skipped[0]).toMatchObject({ reason: "velocity" });
  });
});
