// Tax summary per financial year. Run with: pnpm test
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cell, fyOf, isFy, quarterOf, summarize, toCsv, yearsWithData, type TaxInvoice } from "./tax.ts";

const inv = (number: string | null, date: string, subtotal: number, extra: Partial<TaxInvoice> = {}): TaxInvoice => ({
  number, date, brand: "Mamaearth", status: "paid", subtotal, gst: Math.round(subtotal * 0.18), tds: Math.round(subtotal * 0.1), total: Math.round(subtotal * 1.18), ...extra,
});

describe("quarters and years", () => {
  it("April starts Q1, March is Q4", () => {
    assert.equal(quarterOf("2026-04-01"), 0);
    assert.equal(quarterOf("2026-06-30"), 0);
    assert.equal(quarterOf("2026-07-01"), 1);
    assert.equal(quarterOf("2026-12-31"), 2);
    assert.equal(quarterOf("2027-01-01"), 3);
    assert.equal(quarterOf("2027-03-31"), 3);
  });
  it("financial year", () => {
    assert.equal(fyOf("2026-03-31"), "2025-26");
    assert.equal(fyOf("2026-04-01"), "2026-27");
    assert.equal(fyOf("2099-12-01"), "2099-00");
  });
  it("validates a year label", () => {
    assert.ok(isFy("2026-27"));
    assert.ok(isFy("2099-00"));
    assert.ok(!isFy("2026-28"));
    assert.ok(!isFy("2026"));
    assert.ok(!isFy("../etc"));
  });
});

describe("summarize", () => {
  const invoices = [
    inv("KOL/2026-27/0001", "2026-05-10", 10_000_00),
    inv("KOL/2026-27/0002", "2026-11-02", 20_000_00, { status: "sent" }),
    inv("KOL/2026-27/0003", "2027-02-01", 5_000_00, { status: "void" }),
    inv(null, "2026-11-05", 9_000_00, { status: "draft" }),
    inv("KOL/2025-26/0009", "2026-03-30", 7_000_00),
  ];
  const s = summarize("2026-27", invoices, [{ received_on: "2026-06-01", amount: 10_800_00 }, { received_on: "2026-03-31", amount: 1 }]);
  it("only issued, not cancelled, invoices in the year", () => assert.deepEqual(s.invoices.map((i) => i.number), ["KOL/2026-27/0001", "KOL/2026-27/0002"]));
  it("adds up per quarter by invoice date", () => {
    assert.deepEqual(s.quarters[0], { invoiced: 10_000_00, gst: 1_800_00, tds: 1_000_00, received: 10_800_00 });
    assert.deepEqual(s.quarters[2], { invoiced: 20_000_00, gst: 3_600_00, tds: 2_000_00, received: 0 });
    assert.deepEqual(s.total, { invoiced: 30_000_00, gst: 5_400_00, tds: 3_000_00, received: 10_800_00 });
  });
  it("lists the years that have data, newest first", () => assert.deepEqual(yearsWithData("2026-27", invoices, []), ["2026-27", "2025-26"]));
});

describe("csv", () => {
  it("quotes commas and quotes, and defuses formulas", () => {
    assert.equal(cell("Nykaa, Mumbai"), '"Nykaa, Mumbai"');
    assert.equal(cell('Say "hi"'), '"Say ""hi"""');
    assert.equal(cell("=HYPERLINK(1)"), "'=HYPERLINK(1)");
    assert.equal(cell("-5"), "'-5");
    assert.equal(cell(-5), "-5");
  });
  it("has a BOM, rupees with 2 decimals, and one row per invoice", () => {
    const csv = toCsv(summarize("2026-27", [inv("KOL/2026-27/0001", "2026-05-10", 10_000_00, { brand: "=cmd" })], []), "Riya");
    assert.ok(csv.startsWith("\uFEFF"));
    assert.match(csv, /Q1 \(Apr–Jun\),10000\.00,1800\.00,1000\.00,0\.00/);
    assert.match(csv, /KOL\/2026-27\/0001,2026-05-10,'=cmd,10000\.00/);
  });
});
