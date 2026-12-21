// Tools behind the demo's "Ask AI" (served at /api/mcp/demo). Run with: pnpm test
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { brandPaySpeed, listDeals, moneySummary, schedule, taxSummary, unpaidInvoices } from "./assistant.ts";

const rupee = /^₹[\d,]+$/;

describe("demo assistant tools", () => {
  it("lists active deals, and filters by stage name", () => {
    const all = listDeals();
    assert.ok(!("error" in all) && all.count > 3);
    for (const d of all.deals) {
      assert.match(d.amount, rupee);
      assert.match(d.link, /^\/demo\/creator\/deals\//);
    }
    const raised = listDeals("invoice");
    assert.ok(!("error" in raised) && raised.count > 0 && raised.deals.every((d) => d.stage === "Invoice raised"));
    assert.ok("error" in listDeals("nope"));
  });

  it("lists unpaid invoices with the overdue ones first", () => {
    const { invoices } = unpaidInvoices();
    assert.ok(invoices.length > 0);
    assert.ok(invoices[0].overdue && invoices[0].days_late > 0);
    const firstOnTime = invoices.findIndex((i) => !i.overdue);
    assert.ok(firstOnTime === -1 || invoices.slice(firstOnTime).every((i) => !i.overdue));
  });

  it("adds up money in Indian rupees", () => {
    const m = moneySummary();
    assert.match(m.still_to_come, rupee);
    assert.equal(m.last_6_months.length, 6);
    assert.equal(m.free_invoices_left, "2 of 10");
  });

  it("names how each brand pays", () => {
    const verdicts = brandPaySpeed().brands.map((b) => b.verdict);
    assert.ok(verdicts.every((v) => ["pays fast", "pays late", "no clear pattern yet"].includes(v)));
    assert.ok(verdicts.includes("pays late"));
  });

  it("gives tax per quarter, for the current or a named financial year", () => {
    const now = taxSummary();
    assert.ok(!("error" in now) && now.quarters.length === 4 && now.quarters[0].quarter.startsWith("Q1 Apr"));
    const last = taxSummary("2025-26");
    assert.ok(!("error" in last) && last.financial_year === "2025-26");
    assert.ok("error" in taxSummary("2025"));
    assert.ok("error" in taxSummary("1999-00"));
  });

  it("reads the schedule for a date range, flagging blocked days", () => {
    const s = schedule();
    assert.ok(!("error" in s) && s.items.length > 0 && s.items.every((i) => i.date >= s.from && i.date <= s.to));
    assert.ok(s.items.every((i, n) => n === 0 || s.items[n - 1].date <= i.date));
    assert.ok("error" in schedule("2027-01-10", "2027-01-01"));
  });
});
