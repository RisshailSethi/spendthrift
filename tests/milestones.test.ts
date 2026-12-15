import { describe, expect, it } from "vitest";
import { bonusSummary, spendTotal } from "@/lib/calc";
import type { Milestone } from "@/lib/types";
import { entry, userCard } from "./helpers";

const cumulative: Milestone = { points: 50000, spend: 3000, deadline: "2027-01-31", status: "pending" };
const windowed: Milestone = { points: 10000, spend: 500, deadline: "2027-02-28", opens: "2027-02-01", from: 365, status: "pending" };

describe("spend counting", () => {
  const card = userCard({ approved_date: "2026-11-01", milestones: [cumulative, windowed] });

  it("cumulative milestones count every entry", () => {
    const s = bonusSummary(card, [entry(card.id, "2026-11-05", 1000), entry(card.id, "2026-12-01", 500)], "2026-12-15");
    expect(s.spent).toBe(1500);
    expect(s.active?.remaining).toBe(1500);
  });

  it("windowed milestones only count entries inside the window", () => {
    const entries = [entry(card.id, "2026-11-05", 3000), entry(card.id, "2027-01-31", 400), entry(card.id, "2027-03-01", 400)];
    const inWindow = bonusSummary(card, entries, "2027-02-10").milestones[1];
    expect(inWindow.state).toBe("window");
    expect(inWindow.spent).toBe(0);
    expect(inWindow.remaining).toBe(500);

    const more = [...entries, entry(card.id, "2027-02-01", 200), entry(card.id, "2027-02-28", 300)];
    const met = bonusSummary(card, more, "2027-02-10").milestones[1];
    expect(met.spent).toBe(500);
    expect(met.state).toBe("awaiting");
  });

  it("a window that hasn't opened is scheduled even with spend logged", () => {
    const s = bonusSummary(card, [entry(card.id, "2026-12-01", 5000)], "2026-12-15");
    expect(s.milestones[1].state).toBe("scheduled");
    expect(s.milestones[0].state).toBe("awaiting");
  });

  it("spendTotal filters by an inclusive date range", () => {
    const es = [entry(1, "2026-01-01", 10), entry(1, "2026-01-15", 20.555), entry(1, "2026-02-01", 30)];
    expect(spendTotal(es)).toBe(60.56);
    expect(spendTotal(es, "2026-01-01", "2026-01-15")).toBe(30.56);
    expect(spendTotal(es, "2026-01-16")).toBe(30);
  });
});
