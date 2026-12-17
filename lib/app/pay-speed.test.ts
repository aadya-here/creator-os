// Brand pay speed: brand filters and the "Paisa mila" line. Run with: pnpm test
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { average, fasterBy, paidOnTime, payDays, speedOf } from "./pay-speed.ts";

describe("payDays", () => {
  it("uses the last payment of a fully paid invoice", () => {
    const r = payDays(
      [{ id: "a", status: "paid", sent_on: "2026-11-01" }, { id: "b", status: "sent", sent_on: "2026-11-01" }, { id: "c", status: "paid", sent_on: null }],
      [{ invoice_id: "a", received_on: "2026-11-05" }, { invoice_id: "a", received_on: "2026-11-21" }, { invoice_id: "b", received_on: "2026-11-02" }],
    );
    assert.deepEqual(r, [{ id: "a", days: 20 }]);
  });
  it("never goes negative (paid before the invoice was sent)", () => {
    assert.deepEqual(payDays([{ id: "a", status: "paid", sent_on: "2026-11-10" }], [{ invoice_id: "a", received_on: "2026-11-08" }]), [{ id: "a", days: 0 }]);
  });
  it("crosses month and year ends", () => {
    assert.deepEqual(payDays([{ id: "a", status: "paid", sent_on: "2026-12-20" }], [{ invoice_id: "a", received_on: "2027-01-19" }]), [{ id: "a", days: 30 }]);
  });
});

describe("speedOf", () => {
  it("overdue is always late", () => assert.equal(speedOf(5, true), "late"));
  it("no history says nothing", () => assert.equal(speedOf(null, false), null));
  it("20 days or less is fast", () => { assert.equal(speedOf(20, false), "fast"); assert.equal(speedOf(21, false), null); });
  it("over 45 days is late", () => { assert.equal(speedOf(45, false), null); assert.equal(speedOf(46, false), "late"); });
});

describe("fasterBy", () => {
  it("counts days sooner than usual", () => assert.equal(fasterBy(12, 15), 3));
  it("null when same, slower or no history", () => { assert.equal(fasterBy(15, 15), null); assert.equal(fasterBy(20, 15), null); assert.equal(fasterBy(5, null), null); });
  it("average rounds", () => { assert.equal(average([10, 11]), 11); assert.equal(average([]), null); });
});

describe("paidOnTime", () => {
  const inv = (id: string, due: string, status = "paid") => ({ id, status, due_date: due });
  it("on the due date counts as on time", () => assert.equal(paidOnTime([inv("a", "2026-11-30")], [{ invoice_id: "a", received_on: "2026-11-30" }]), true));
  it("a day late is late", () => assert.equal(paidOnTime([inv("a", "2026-11-30")], [{ invoice_id: "a", received_on: "2026-12-01" }]), false));
  it("judged by the last part payment", () => assert.equal(paidOnTime([inv("a", "2026-11-30")], [{ invoice_id: "a", received_on: "2026-11-10" }, { invoice_id: "a", received_on: "2026-12-04" }]), false));
  it("every paid invoice must be on time", () => assert.equal(paidOnTime([inv("a", "2026-11-30"), inv("b", "2026-12-30")], [{ invoice_id: "a", received_on: "2026-11-20" }, { invoice_id: "b", received_on: "2027-01-02" }]), false));
  it("nothing paid: no verdict", () => { assert.equal(paidOnTime([], []), null); assert.equal(paidOnTime([inv("a", "2026-11-30", "void")], []), null); });
});
