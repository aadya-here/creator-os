/**
 * Tax summary for one Indian financial year (April to March), by quarter: what was invoiced, the GST on it,
 * the TDS brands deducted, and the money that came in. For the creator's accountant; not tax advice.
 */

export type TaxInvoice = { number: string | null; date: string; brand: string; status: string; subtotal: number; gst: number; tds: number; total: number };
export type TaxPayment = { received_on: string; amount: number };
export type Quarter = { invoiced: number; gst: number; tds: number; received: number };
export type TaxSummary = { fy: string; quarters: Quarter[]; total: Quarter; invoices: TaxInvoice[] };

/** Quarter labels, in financial-year order. */
export const QUARTER_MONTHS = ["Apr–Jun", "Jul–Sep", "Oct–Dec", "Jan–Mar"] as const;

/** 0 for April–June … 3 for January–March. */
export function quarterOf(iso: string) {
  const m = Number(iso.slice(5, 7));
  return m >= 4 ? Math.floor((m - 4) / 3) : 3;
}

/** "2026-12-15" → "2026-27" (same rule as lib/app/dates, kept here so this file has no imports). */
export function fyOf(iso: string) {
  const y = Number(iso.slice(0, 4));
  const start = Number(iso.slice(5, 7)) >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

export const isFy = (s: string) => /^\d{4}-\d{2}$/.test(s) && (Number(s.slice(0, 4)) + 1) % 100 === Number(s.slice(5));

/** Issued invoices only: drafts have no number and cancelled ones don't count. */
const counts = (i: TaxInvoice) => !!i.number && i.status !== "draft" && i.status !== "void";

export function summarize(fy: string, invoices: TaxInvoice[], payments: TaxPayment[]): TaxSummary {
  const quarters: Quarter[] = Array.from({ length: 4 }, () => ({ invoiced: 0, gst: 0, tds: 0, received: 0 }));
  const mine = invoices.filter((i) => counts(i) && fyOf(i.date) === fy).sort((a, b) => a.date.localeCompare(b.date) || (a.number ?? "").localeCompare(b.number ?? ""));
  for (const i of mine) {
    const q = quarters[quarterOf(i.date)];
    q.invoiced += i.subtotal;
    q.gst += i.gst;
    q.tds += i.tds;
  }
  for (const p of payments) if (fyOf(p.received_on) === fy) quarters[quarterOf(p.received_on)].received += p.amount;
  const total = quarters.reduce((t, q) => ({ invoiced: t.invoiced + q.invoiced, gst: t.gst + q.gst, tds: t.tds + q.tds, received: t.received + q.received }), { invoiced: 0, gst: 0, tds: 0, received: 0 });
  return { fy, quarters, total, invoices: mine };
}

/** Every financial year that has an issued invoice or a payment, newest first; always includes `current`. */
export function yearsWithData(current: string, invoices: TaxInvoice[], payments: TaxPayment[]) {
  const ys = new Set([current, ...invoices.filter(counts).map((i) => fyOf(i.date)), ...payments.map((p) => fyOf(p.received_on))]);
  return [...ys].sort().reverse();
}

/* ───────── CSV (opens in Excel) ───────── */

const rupees = (paise: number) => (paise / 100).toFixed(2);
/** Quotes a field, and stops a spreadsheet from treating text as a formula. */
export function cell(v: string | number) {
  let s = String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(s: TaxSummary, name: string) {
  const rows: (string | number)[][] = [
    [`Tax summary FY ${s.fy}`, name],
    ["For your accountant. Not tax advice. Amounts in rupees."],
    [],
    ["Quarter", "Invoiced (before GST)", "GST charged", "TDS deducted by brands", "Money received"],
    ...s.quarters.map((q, i) => [`Q${i + 1} (${QUARTER_MONTHS[i]})`, rupees(q.invoiced), rupees(q.gst), rupees(q.tds), rupees(q.received)]),
    ["Total", rupees(s.total.invoiced), rupees(s.total.gst), rupees(s.total.tds), rupees(s.total.received)],
    [],
    ["Invoice", "Date", "Brand", "Before GST", "GST", "TDS", "Invoice total", "Status"],
    ...s.invoices.map((i) => [i.number ?? "", i.date, i.brand, rupees(i.subtotal), rupees(i.gst), rupees(i.tds), rupees(i.total), i.status]),
  ];
  // BOM so Excel reads the file as UTF-8 (brand names in Hindi, the ₹ sign)
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
