import { describe, expect, it } from "vitest";
import { eligibilityFor, velocityHits } from "@/lib/calc";
import type { CatalogCard, Issuer, UserCard, VelocityRule } from "@/lib/types";
import { TODAY, catalogCard, catalogMap, issuer, player, userCard } from "./helpers";

function check(cc: CatalogCard, cards: UserCard[], iss: Issuer = issuer(), extra: Parameters<typeof eligibilityFor>[7] = {}, catalog = catalogMap(cc)) {
  return eligibilityFor(cc, iss, cards, catalog, player(), null, TODAY, { velocityRules: [], ...extra });
}

describe("rule scopes", () => {
  it("card: only the same card starts the clock", () => {
    const target = catalogCard({ slug: "a" });
    const other = catalogCard({ slug: "b" });
    const catalog = catalogMap(target, other);
    const closedOther = userCard({ catalog_slug: "b", status: "closed", approved_date: "2026-01-01", closed_date: "2026-06-01" });
    expect(check(target, [closedOther], issuer(), {}, catalog).state).toBe("eligible");
    const closedSame = userCard({ catalog_slug: "a", status: "closed", approved_date: "2026-01-01", closed_date: "2026-06-01" });
    const e = check(target, [closedSame], issuer(), {}, catalog);
    expect(e.state).toBe("cooldown");
    expect(e.eligibleFrom).toBe("2027-06-01");
  });

  it("family: any card in the same family counts", () => {
    const target = catalogCard({ slug: "a", family: "aero", churn_scope: "family" });
    const sibling = catalogCard({ slug: "b", family: "aero", churn_scope: "family" });
    const stranger = catalogCard({ slug: "c", family: "cash", churn_scope: "family" });
    const catalog = catalogMap(target, sibling, stranger);
    const closed = (slug: string) => userCard({ catalog_slug: slug, status: "closed", approved_date: "2026-01-01", closed_date: "2026-03-01" });
    expect(check(target, [closed("b")], issuer(), {}, catalog).state).toBe("cooldown");
    expect(check(target, [closed("c")], issuer(), {}, catalog).state).toBe("eligible");
    expect(check(target, [userCard({ catalog_slug: "b", approved_date: "2026-01-01" })], issuer(), {}, catalog).state).toBe("held");
  });

  it("issuer: any card from the issuer counts", () => {
    const target = catalogCard({ slug: "a", churn_scope: "issuer", churn_months: 24 });
    const other = catalogCard({ slug: "b" });
    const catalog = catalogMap(target, other);
    const e = check(target, [userCard({ catalog_slug: "b", status: "closed", approved_date: "2025-01-01", closed_date: "2025-12-01" })], issuer(), {}, catalog);
    expect(e.state).toBe("cooldown");
    expect(e.eligibleFrom).toBe("2027-12-01");
    const elsewhere = userCard({ catalog_slug: null, issuer_id: "other", status: "closed", approved_date: "2026-01-01", closed_date: "2026-06-01" });
    expect(check(target, [elsewhere], issuer(), {}, catalog).state).toBe("eligible");
  });

  it("none: only a caution, never a cooldown", () => {
    const target = catalogCard({ slug: "a", churn_scope: "none" });
    const e = check(target, [userCard({ catalog_slug: "a", status: "closed", approved_date: "2026-01-01", closed_date: "2026-06-01" })]);
    expect(e.state).toBe("eligible");
    expect(e.cautions.some((c) => c.includes("no published rule"))).toBe(true);
  });

  it("lifetime: once per card, forever", () => {
    const target = catalogCard({ slug: "a", churn_scope: "lifetime", churn_months: null });
    const e = check(target, [userCard({ catalog_slug: "a", status: "closed", approved_date: "2015-01-01", closed_date: "2016-01-01" })]);
    expect(e.state).toBe("once");
    expect(check(target, []).state).toBe("eligible");
  });

  it("returns the rule id, confidence and source", () => {
    const e = check(catalogCard({ slug: "a" }), [], issuer({ id: "td", confidence: "reported", source_url: "https://example.com/terms" }));
    expect(e.ruleId).toBe("td");
    expect(e.confidence).toBe("reported");
    expect(e.sourceUrl).toBe("https://example.com/terms");
  });
});

describe("clock_starts", () => {
  const target = catalogCard({ slug: "a" });
  const past = userCard({
    catalog_slug: "a",
    status: "closed",
    approved_date: "2026-01-10",
    bonus_received_date: "2026-04-20",
    closed_date: "2026-02-15",
  });
  const cases: [Issuer["clock_starts"], string][] = [
    ["approval", "2026-01-10"],
    ["closure", "2026-02-15"],
    ["bonus_received", "2026-04-20"],
    ["latest_of_any", "2026-04-20"],
  ];
  for (const [clock, start] of cases) {
    it(`${clock} counts from ${start}`, () => {
      const e = check(target, [past], issuer({ clock_starts: clock }));
      expect(e.clockStarts).toBe(clock);
      expect(e.clockStart).toBe(start);
      expect(e.eligibleFrom).toBe(start.replace("2026", "2027"));
    });
  }

  it("approval-based clock can already have passed while closure-based has not", () => {
    const card = userCard({ catalog_slug: "a", status: "closed", approved_date: "2025-06-01", closed_date: "2026-06-01" });
    expect(check(target, [card], issuer({ clock_starts: "approval" })).state).toBe("eligible");
    expect(check(target, [card], issuer({ clock_starts: "closure" })).state).toBe("cooldown");
  });

  it("bonus_received falls back to approval when the bonus date is unknown", () => {
    const card = userCard({ catalog_slug: "a", status: "closed", approved_date: "2026-03-01", closed_date: "2026-05-01" });
    expect(check(target, [card], issuer({ clock_starts: "bonus_received" })).clockStart).toBe("2026-03-01");
  });
});

describe("product switches", () => {
  const a = catalogCard({ slug: "a" });
  const b = catalogCard({ slug: "b" });
  const catalog = catalogMap(a, b);
  // Opened as "a" in 2023, switched to "b" this year, still open as "b".
  const switchedToB = userCard({
    catalog_slug: "b",
    approved_date: "2023-01-01",
    product_changes: [{ date: "2026-09-01", from_slug: "a", to_slug: "b" }],
  });
  // Opened as "b" in 2023, switched away to "a" this year, then closed.
  const switchedAwayFromB = userCard({
    catalog_slug: "a",
    status: "closed",
    approved_date: "2023-01-01",
    closed_date: "2026-10-01",
    product_changes: [{ date: "2026-08-01", from_slug: "b", to_slug: "a" }],
  });

  it("not counted: switching away from a card doesn't restart its clock", () => {
    const e = check(a, [switchedToB], issuer({ counts_product_switch: false }), {}, catalog);
    expect(e.state).toBe("eligible");
  });

  it("counted: switching away from a card restarts its clock on the switch date", () => {
    const e = check(a, [switchedToB], issuer({ counts_product_switch: true }), {}, catalog);
    expect(e.state).toBe("cooldown");
    expect(e.clockStart).toBe("2026-09-01");
  });

  it("not counted: a product you switched into and then away from doesn't block it", () => {
    const passedThrough = userCard({
      catalog_slug: "b",
      approved_date: "2023-01-01",
      product_changes: [
        { date: "2026-05-01", from_slug: "b", to_slug: "a" },
        { date: "2026-08-01", from_slug: "a", to_slug: "b" },
      ],
    });
    expect(check(a, [passedThrough], issuer({ counts_product_switch: false }), {}, catalog).state).toBe("eligible");
    expect(check(a, [passedThrough], issuer({ counts_product_switch: true }), {}, catalog).state).toBe("cooldown");
  });

  it("not counted: closing the account as a switched-into product still counts as closing it", () => {
    const e = check(a, [switchedAwayFromB], issuer({ counts_product_switch: false }), {}, catalog);
    expect(e.state).toBe("cooldown");
    expect(e.clockStart).toBe("2026-10-01");
  });

  it("counted: a product you switched into counts from the switch", () => {
    const e = check(a, [switchedAwayFromB], issuer({ counts_product_switch: true, clock_starts: "approval" }), {}, catalog);
    expect(e.state).toBe("cooldown");
    expect(e.clockStart).toBe("2026-08-01");
  });

  it("holding a card through a switch always counts as holding it", () => {
    expect(check(b, [switchedToB], issuer({ counts_product_switch: false }), {}, catalog).state).toBe("held");
  });
});

describe("income", () => {
  it("adds a caution when neither personal nor household income qualifies", () => {
    const cc = catalogCard({ slug: "a", min_personal_income: 60000, min_household_income: 100000 });
    const e = eligibilityFor(cc, issuer(), [], catalogMap(cc), player({ income: 50000 }), 90000, TODAY);
    expect(e.cautions.some((c) => c.startsWith("Needs"))).toBe(true);
    const ok = eligibilityFor(cc, issuer(), [], catalogMap(cc), player({ income: 50000 }), 120000, TODAY);
    expect(ok.cautions.some((c) => c.startsWith("Needs"))).toBe(false);
  });
});

describe("velocity", () => {
  const rule: VelocityRule = { id: "r", issuer_id: "bank", window_months: 12, max_applications: 2, message: "{issuer}: {count} in {months} months" };
  const cc = catalogCard({ slug: "new" });

  it("counts approved/applied cards and unlinked inquiries inside the window", () => {
    const cards = [userCard({ approved_date: "2026-03-01" }), userCard({ status: "pending", applied_date: "2026-12-01" })];
    const e = check(cc, cards, issuer(), { velocityRules: [rule] });
    expect(e.cautions).toContain("TB: 2 in 12 months");

    const one = [userCard({ approved_date: "2026-03-01" })];
    expect(check(cc, one, issuer(), { velocityRules: [rule] }).cautions).toHaveLength(0);
    const inquiries = [{ id: 1, user_id: 1, player_id: 1, user_card_id: null, lender: "Test Bank", reason: null, date: "2026-10-01", equifax: true, transunion: false }];
    expect(check(cc, one, issuer(), { velocityRules: [rule], inquiries }).cautions).toHaveLength(1);
  });

  it("ignores applications outside the window and other issuers", () => {
    const cards = [userCard({ approved_date: "2025-11-01" }), userCard({ issuer_id: "other", approved_date: "2026-11-01" }), userCard({ approved_date: "2026-11-01" })];
    expect(check(cc, cards, issuer(), { velocityRules: [rule] }).cautions).toHaveLength(0);
  });

  it("keeps the built-in BMO rule as one entry", async () => {
    const { VELOCITY_RULES } = await import("@/lib/seed/reference");
    expect(VELOCITY_RULES).toHaveLength(1);
    const hits = velocityHits("bmo", { name: "BMO", short_name: "BMO" }, [
      { issuer_id: "bmo", approved_date: "2026-02-01", applied_date: null },
      { issuer_id: "bmo", approved_date: null, applied_date: "2026-12-01" },
    ], [], TODAY, VELOCITY_RULES);
    expect(hits.map((h) => h.message)).toEqual(["BMO may decline you: you've opened 2 BMO cards in the past 12 months."]);
  });
});
