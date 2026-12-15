import { describe, expect, it } from "vitest";
import demoV1 from "./fixtures/demo-v1.json";
import backupV1 from "./fixtures/backup-v1.json";
import { normalize } from "@/lib/store";

type V1Card = { id: number; spend_progress: number; retention_offers: string | null; product_change: string | null; notes: string | null; approved_date: string | null };

function allIds(d: ReturnType<typeof normalize>) {
  return [d.players, d.cards, d.spend, d.inquiries, d.scores, d.balances, d.redemptions, d.referrals, d.bankBonuses].flatMap((l) =>
    (l as { id: number }[]).map((x) => x.id)
  );
}

describe("v1 → v2 migration", () => {
  for (const [name, fixture] of [
    ["demo data", demoV1],
    ["a v1 backup", backupV1],
  ] as const) {
    describe(name, () => {
      const v1 = structuredClone(fixture) as unknown as { cards: V1Card[]; nextId: number } & Record<string, unknown>;
      const v2 = normalize(structuredClone(fixture));

      it("becomes version 2", () => {
        expect(v2.version).toBe(2);
      });

      it("turns each spend total into one opening-balance entry dated on approval", () => {
        for (const c of v1.cards) {
          const entries = v2.spend.filter((e) => e.user_card_id === c.id);
          if (c.spend_progress > 0) {
            expect(entries).toHaveLength(1);
            expect(entries[0].amount).toBe(c.spend_progress);
            expect(entries[0].source).toBe("manual");
            if (c.approved_date) expect(entries[0].date).toBe(c.approved_date);
          } else expect(entries).toHaveLength(0);
        }
        const v1Total = v1.cards.reduce((s, c) => s + c.spend_progress, 0);
        expect(v2.spend.reduce((s, e) => s + e.amount, 0)).toBeCloseTo(v1Total, 2);
      });

      it("moves free-text retention and product-change values into notes", () => {
        for (const c of v1.cards) {
          const card = v2.cards.find((x) => x.id === c.id)!;
          expect(card.retention_offers).toEqual([]);
          expect(card.product_changes).toEqual([]);
          expect("spend_progress" in card).toBe(false);
          expect("product_change" in card).toBe(false);
          if (c.notes) expect(card.notes).toContain(c.notes);
          if (c.retention_offers) expect(card.notes).toContain(c.retention_offers);
          if (c.product_change) expect(card.notes).toContain(c.product_change);
        }
      });

      it("keeps every other record unchanged", () => {
        for (const k of ["inquiries", "scores", "balances", "redemptions", "referrals", "bankBonuses", "valuations", "profile", "onboarded"] as const) {
          expect(v2[k]).toEqual(v1[k]);
        }
        expect(v2.players.map(({ monthly_spend, ...p }) => p)).toEqual(v1.players);
        expect(v2.players.every((p) => p.monthly_spend === null)).toBe(true);
        expect(v2.cards).toHaveLength(v1.cards.length);
      });

      it("keeps ids unique and nextId ahead of them", () => {
        const ids = allIds(v2);
        expect(new Set(ids).size).toBe(ids.length);
        expect(v2.nextId).toBeGreaterThan(Math.max(...ids));
      });

      it("is stable when normalized again (v2 round trip)", () => {
        expect(normalize(JSON.parse(JSON.stringify(v2)))).toEqual(v2);
      });
    });
  }

  it("records the old free text with labels", () => {
    const card = normalize(structuredClone(backupV1)).cards.find((c) => c.id === 2)!;
    expect(card.notes).toBe("Sock drawer card\n\nRetention offers: Jan 2026: offered 10k points, declined\n\nProduct switched to: TD Rewards Visa");
  });

  it("dates the opening balance on the applied date when there's no approval", () => {
    const entry = normalize(structuredClone(backupV1)).spend.find((e) => e.user_card_id === 3)!;
    expect(entry.date).toBe("2026-12-01");
  });

  it("rejects data that isn't SpendThrift's or is from a newer version", () => {
    expect(() => normalize({ hello: 1 })).toThrow("Not a SpendThrift backup.");
    expect(() => normalize({ ...backupV1, version: 99 })).toThrow(/newer version/);
  });
});

describe("current demo data", () => {
  it("is valid v2 data that survives a backup round trip", async () => {
    const { buildDemoData } = await import("@/lib/demo");
    const d = buildDemoData();
    expect(d.version).toBe(2);
    expect(d.spend.length).toBeGreaterThan(0);
    expect(normalize(JSON.parse(JSON.stringify(d)))).toEqual(d);
  });
});
