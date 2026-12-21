import { payable, type LineItem } from "./invoice";

export type InvoiceData = {
  number: string | null; status: string; date: string; due_date: string | null; lines: LineItem[];
  subtotal: number; gst: number; tds: number; total: number; payable: number; paid: number;
  creator: string; gstOn: boolean;
  ws: { address: string | null; gstin: string | null; pan_last4: string | null; upi_id: string | null; bank_name: string | null; bank_account: string | null; bank_ifsc: string | null; logo_url: string | null };
  brand: { name: string; billing_address: string | null; gstin: string | null };
};

type Doc = {
  inv: { number: string | null; status: string; date: string; due_date: string | null; line_items: unknown; subtotal_paise: number | string; gst_paise: number | string; tds_paise: number | string; total_paise: number | string };
  ws: InvoiceData["ws"] | null; brand: InvoiceData["brand"] | null; payments: { amount_paise: number | string }[]; creator: string;
};

export function toInvoiceData(d: Doc): InvoiceData {
  const { inv } = d;
  return {
    number: inv.number, status: inv.status, date: inv.date, due_date: inv.due_date,
    lines: (Array.isArray(inv.line_items) ? inv.line_items : []) as LineItem[],
    subtotal: Number(inv.subtotal_paise), gst: Number(inv.gst_paise), tds: Number(inv.tds_paise), total: Number(inv.total_paise), payable: payable(inv),
    paid: d.payments.reduce((n, p) => n + Number(p.amount_paise), 0), creator: d.creator, gstOn: Number(inv.gst_paise) > 0,
    ws: d.ws ?? { address: null, gstin: null, pan_last4: null, upi_id: null, bank_name: null, bank_account: null, bank_ifsc: null, logo_url: null },
    brand: d.brand ?? { name: "", billing_address: null, gstin: null },
  };
}
