/** How quickly a brand pays: days from sending the invoice to the last payment that cleared it. */

export type PaidInvoice = { id: string; status: string; sent_on: string | null };
export type Payment = { invoice_id: string; received_on: string };
export type Speed = "fast" | "late" | null;

/** Pays within this many days of the invoice: "pays fast". */
export const FAST_DAYS = 20;
/** Takes longer than this on average: "pays late", same as having an overdue invoice. */
export const SLOW_DAYS = 45;

const days = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** Days to pay for each fully paid invoice (sent date known), in the order given. */
export function payDays(invoices: PaidInvoice[], payments: Payment[]): { id: string; days: number }[] {
  const out: { id: string; days: number }[] = [];
  for (const i of invoices) {
    if (i.status !== "paid" || !i.sent_on) continue;
    const last = payments.filter((p) => p.invoice_id === i.id).map((p) => p.received_on).sort().pop();
    if (last) out.push({ id: i.id, days: Math.max(0, days(i.sent_on, last)) });
  }
  return out;
}

export const average = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

/** "fast", "late", or null when there isn't enough to say. An overdue invoice right now always means "late". */
export function speedOf(avgDays: number | null, hasOverdue: boolean): Speed {
  if (hasOverdue) return "late";
  if (avgDays === null) return null;
  if (avgDays <= FAST_DAYS) return "fast";
  if (avgDays > SLOW_DAYS) return "late";
  return null;
}

/** Was the deal paid by its invoices' due dates? null when nothing was paid. */
export function paidOnTime(invoices: { id: string; status: string; due_date: string | null }[], payments: Payment[]): boolean | null {
  const paid = invoices.filter((i) => i.status === "paid" && i.due_date);
  if (!paid.length) return null;
  return paid.every((i) => {
    const last = payments.filter((p) => p.invoice_id === i.id).map((p) => p.received_on).sort().pop();
    return !!last && last <= i.due_date!;
  });
}

/** For "Paisa mila": how many days sooner than this brand usually pays (null when not sooner or no history). */
export function fasterBy(thisDays: number, usualDays: number | null): number | null {
  if (usualDays === null) return null;
  const d = usualDays - thisDays;
  return d >= 1 ? d : null;
}
