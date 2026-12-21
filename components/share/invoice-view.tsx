import { fmtDate } from "@/lib/app/dates";
import type { InvoiceData } from "@/lib/app/invoice-data";
import { formatPaise } from "@/lib/app/money";

/** The invoice as a page: used for the brand's share page and the creator's preview. Plain markup, no client code. */
export function InvoiceView({ d }: { d: InvoiceData }) {
  const row = (label: string, value: string, strong = false) => (
    <div className={`flex justify-between gap-6 py-1 ${strong ? "text-lg font-extrabold" : ""}`}><dt>{label}</dt><dd>{value}</dd></div>
  );
  return (
    <article data-theme="light" className="rounded-3xl border border-line bg-white p-5 text-sm sm:p-8">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {d.ws.logo_url && <img src={d.ws.logo_url} alt="" className="mb-3 h-12 w-auto max-w-40 object-contain" />}
          <p className="text-lg font-extrabold">{d.creator}</p>
          {d.ws.address && <p className="whitespace-pre-line text-ink-soft">{d.ws.address}</p>}
          {d.ws.gstin && <p className="text-ink-soft">GSTIN: {d.ws.gstin}</p>}
        </div>
        <div className="text-right">
          <p className="font-display text-2xl font-extrabold tracking-tight">{d.gstOn ? "TAX INVOICE" : "INVOICE"}</p>
          <p className="font-semibold">{d.number ?? "Draft"}</p>
          <p className="text-ink-soft">Date: {fmtDate(d.date, "en-IN", true)}</p>
          {d.due_date && <p className="text-ink-soft">Due: {fmtDate(d.due_date, "en-IN", true)}</p>}
        </div>
      </header>

      <section className="mt-6">
        <p className="text-xs font-bold text-ink-soft uppercase">Bill to</p>
        <p className="font-bold">{d.brand.name}</p>
        {d.brand.billing_address && <p className="whitespace-pre-line text-ink-soft">{d.brand.billing_address}</p>}
        {d.brand.gstin && <p className="text-ink-soft">GSTIN: {d.brand.gstin}</p>}
      </section>

      <table className="mt-6 w-full">
        <thead><tr className="border-b border-line text-left text-xs text-ink-soft uppercase"><th className="py-2 font-bold">Description</th><th className="py-2 text-right font-bold">Amount</th></tr></thead>
        <tbody>{d.lines.map((l, i) => <tr key={i} className="border-b border-line/60"><td className="py-2 pr-4">{l.description}</td><td className="py-2 text-right whitespace-nowrap">{formatPaise(l.amount_paise)}</td></tr>)}</tbody>
      </table>

      <dl className="mt-4 ml-auto max-w-xs">
        {row("Subtotal", formatPaise(d.subtotal))}
        {d.gst > 0 && row("GST (18%)", formatPaise(d.gst))}
        {row("Total", formatPaise(d.total), !d.tds)}
        {d.tds > 0 && row("Less: TDS (to be deducted)", `− ${formatPaise(d.tds)}`)}
        {d.tds > 0 && row("Amount payable", formatPaise(d.payable), true)}
        {d.paid > 0 && row("Received", formatPaise(d.paid))}
      </dl>

      {(d.ws.upi_id || d.ws.bank_account) && (
        <section className="mt-6 rounded-2xl bg-cream p-4">
          <p className="mb-1 text-xs font-bold text-ink-soft uppercase">Payment details</p>
          {d.ws.upi_id && <p>UPI: <span className="font-semibold">{d.ws.upi_id}</span></p>}
          {d.ws.bank_account && <p>Bank: {d.ws.bank_name} · A/c {d.ws.bank_account}{d.ws.bank_ifsc ? ` · IFSC ${d.ws.bank_ifsc}` : ""}</p>}
        </section>
      )}
    </article>
  );
}
