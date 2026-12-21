// Trial and paywall rules (docs/remaining-work.md §5.1). Run with: pnpm test
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { trialState, type Plan } from "./plans.ts";

const creator = (used: number, paid = false): Plan => ({ kind: "creator", paid, trialEndsAt: null, invoicesUsed: used, invoiceLimit: 10 });
const team = (kind: "agency" | "business", endsInDays: number, paid = false): Plan => ({
  kind, paid, invoicesUsed: null, invoiceLimit: 10, trialEndsAt: new Date(Date.UTC(2027, 0, 1) + endsInDays * 864e5).toISOString(),
});
const NOW = Date.UTC(2027, 0, 1);

describe("creator: 10 free invoices", () => {
  it("counts down and is over at 10", () => {
    assert.deepEqual(trialState(creator(0), NOW), { type: "invoices", used: 0, limit: 10, left: 10, over: false });
    assert.deepEqual(trialState(creator(9), NOW), { type: "invoices", used: 9, limit: 10, left: 1, over: false });
    assert.deepEqual(trialState(creator(10), NOW), { type: "invoices", used: 10, limit: 10, left: 0, over: true });
    assert.equal(trialState(creator(14), NOW).type === "invoices" && trialState(creator(14), NOW).left, 0);
  });
  it("paid means no limit", () => assert.deepEqual(trialState(creator(40, true), NOW), { type: "paid" }));
});

describe("agency and business: 15 days", () => {
  it("rounds part days up, ends at zero", () => {
    assert.deepEqual(trialState(team("agency", 15), NOW), { type: "days", left: 15, over: false });
    assert.deepEqual(trialState(team("business", 0.2), NOW), { type: "days", left: 1, over: false });
    assert.deepEqual(trialState(team("agency", 0), NOW), { type: "days", left: 0, over: true });
    assert.deepEqual(trialState(team("agency", -3), NOW), { type: "days", left: 0, over: true });
  });
  it("no trial date counts as ended; paid overrides", () => {
    assert.deepEqual(trialState({ ...team("agency", 5), trialEndsAt: null }, NOW), { type: "days", left: 0, over: true });
    assert.deepEqual(trialState(team("agency", -3, true), NOW), { type: "paid" });
  });
});
