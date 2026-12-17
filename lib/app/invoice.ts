export type LineItem = { description: string; amount_paise: number };
export const GST_RATE = 18;
export const TDS_RATES = [0, 1, 2, 10] as const;

export function totals(lines: LineItem[], gstOn: boolean, tdsPct: number) {
  const subtotal = lines.reduce((n, l) => n + Math.max(0, l.amount_paise || 0), 0);
  const gst = gstOn ? Math.round((subtotal * GST_RATE) / 100) : 0;
  const tds = tdsPct > 0 ? Math.round((subtotal * tdsPct) / 100) : 0; // TDS is on the amount before GST
  const total = subtotal + gst;
  return { subtotal, gst, tds, total, payable: total - tds };
}

export type InvoiceLike = { status: string; due_date: string | null; total_paise: number | string; tds_paise: number | string };
export const payable = (i: Pick<InvoiceLike, "total_paise" | "tds_paise">) => Number(i.total_paise) - Number(i.tds_paise);
export const isOverdue = (i: InvoiceLike, today: string) => (i.status === "sent" || i.status === "viewed") && !!i.due_date && i.due_date < today;

/** UPI deep link: opens the payer's UPI app with amount and payee filled in. */
export function upiLink(opts: { upi: string; name: string; amountPaise: number; note: string }) {
  const q = new URLSearchParams({ pa: opts.upi, pn: opts.name, am: (opts.amountPaise / 100).toFixed(2), cu: "INR", tn: opts.note });
  return `upi://pay?${q.toString().replace(/\+/g, "%20")}`;
}

export const UPI_ID = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;
export const GSTIN = /^[0-9]{2}[A-Z0-9]{13}$/;
export const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;
