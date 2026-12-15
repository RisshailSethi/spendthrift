import { describe, expect, it } from "vitest";
import { buildImportRows, guessMapping, parseAmount, parseCsv, parseDate } from "@/lib/csv";
import { buildReminders, toIcs } from "@/lib/ics";
import { bonusSummary, nextFee } from "@/lib/calc";
import { userCard } from "./helpers";

describe("CSV import", () => {
  const csv = 'Date,Description,Amount\n2026-12-01,"LOBLAWS #123, TORONTO",54.20\n2026-12-02,PAYMENT - THANK YOU,-500.00\n2026-12-03,NETFLIX,16.99\n2026-12-03,NETFLIX,16.99\n';

  it("parses quoted cells and guesses the mapping", () => {
    const rows = parseCsv(csv);
    expect(rows[1][1]).toBe("LOBLAWS #123, TORONTO");
    expect(guessMapping(rows)).toMatchObject({ hasHeader: true, date: 0, description: 1, amount: 2, purchases: "positive" });
  });

  it("excludes payments and duplicates by default", () => {
    const rows = parseCsv(csv);
    const out = buildImportRows(rows, guessMapping(rows), [{ date: "2026-12-01", amount: 54.2, note: "loblaws #123,  toronto" }]);
    expect(out.map((r) => [r.include, r.isCredit, r.duplicate])).toEqual([
      [false, false, true],
      [false, true, false],
      [true, false, false],
      [false, false, true],
    ]);
  });

  it("handles negative-purchase statements and separate credit columns", () => {
    const rows = parseCsv("Transaction Date;Merchant;Debit;Credit\n03/12/2026;Shell;45,10;\n04/12/2026;Refund;;20,00\n31/12/2026;Metro;12,00;\n");
    const m = guessMapping(rows);
    expect(m).toMatchObject({ amount: 2, credit: 3, dateOrder: "dmy" });
    const out = buildImportRows(rows, m, []);
    expect(out.map((r) => [r.date, r.amount, r.include])).toEqual([
      ["2026-12-03", 45.1, true],
      ["2026-12-04", -20, false],
      ["2026-12-31", 12, true],
    ]);
  });

  it("reads amounts and dates in common formats", () => {
    expect(parseAmount("$1,234.56")).toBe(1234.56);
    expect(parseAmount("(12.00)")).toBe(-12);
    expect(parseAmount("12.00 CR")).toBe(-12);
    expect(parseAmount("abc")).toBeNull();
    expect(parseDate("12/31/2026", "mdy")).toBe("2026-12-31");
    expect(parseDate("Dec 3, 2026")).toBe("2026-12-03");
    expect(parseDate("02/30/2026", "mdy")).toBeNull();
  });
});

describe("calendar export", () => {
  it("covers deadlines, window openings, fees and retention calls", () => {
    const card = userCard({
      name: "Gold; card",
      approved_date: "2026-03-01",
      annual_fee: 250,
      milestones: [
        { points: 40000, spend: 3000, deadline: "2027-01-10", status: "pending" },
        { points: 10000, spend: 500, deadline: "2027-03-31", opens: "2027-03-01", from: 365, status: "pending" },
      ],
    });
    const today = "2026-12-15";
    const events = buildReminders([{ card, bonus: bonusSummary(card, [], today), fee: nextFee(card, today) }], today);
    expect(events.map((e) => [e.date, e.uid.split("-")[0]])).toEqual([
      ["2027-01-10", "spend"],
      ["2027-01-30", "retention"],
      ["2027-03-01", "fee"],
      ["2027-03-01", "window"],
    ]);
    const ics = toIcs(events, new Date("2026-12-15T00:00:00Z"));
    expect(ics).toContain("DTSTART;VALUE=DATE:20270110");
    expect(ics).toContain("SUMMARY:Minimum spend deadline: Gold\\; card");
    expect(ics.split("\r\n").every((l) => l.length <= 75)).toBe(true);
  });
});
