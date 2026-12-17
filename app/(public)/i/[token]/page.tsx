import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { InvoiceView } from "@/components/share/invoice-view";
import { ViewBeacon } from "@/components/share/view-beacon";
import { invoiceDoc, isToken } from "@/lib/app/data";
import { todayIST } from "@/lib/app/dates";
import { upiLink } from "@/lib/app/invoice";
import { toInvoiceData } from "@/lib/app/invoice-data";
import { formatPaise } from "@/lib/app/money";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Invoice", robots: { index: false, follow: false } };

/** What the brand sees: no account, no sign-in. Reached only through the unguessable link. */
export default async function InvoicePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isToken(token)) notFound();
  const doc = await invoiceDoc(createAdminClient(), { token });
  if (!doc || doc.inv.status === "draft") notFound();
  const d = toInvoiceData(doc);

  const open = d.status === "sent" || d.status === "viewed";
  const left = Math.max(0, d.payable - d.paid);
  const link = open && d.ws.upi_id && left > 0 ? upiLink({ upi: d.ws.upi_id, name: d.creator, amountPaise: left, note: `Invoice ${d.number}` }) : null;
  const qr = link ? await QRCode.toDataURL(link, { margin: 1, width: 240 }) : null;
  const overdue = open && !!d.due_date && d.due_date < todayIST();

  return (
    <div data-theme="light" className="min-h-dvh bg-cream text-ink">
      <ViewBeacon kind="invoice" token={token} />
      <main className="mx-auto max-w-2xl px-4 py-6 pb-32">
        <p className="mb-4 text-ink-soft">Invoice from <span className="font-bold text-ink">{d.creator}</span></p>
        {d.status === "paid" && <p className="mb-4 rounded-2xl bg-mint/15 p-4 font-bold">✓ Paid. Thank you!</p>}
        {d.status === "void" && <p className="mb-4 rounded-2xl bg-ink/5 p-4 font-bold">This invoice was cancelled by the sender.</p>}
        {overdue && <p className="mb-4 rounded-2xl bg-late-soft p-4 font-semibold text-late">This invoice is past its due date.</p>}
        <InvoiceView d={d} />
        <div className="mt-4 text-sm font-semibold">
          <a href={`/api/pdf/invoice/${token}`} className="inline-flex min-h-11 items-center underline">Download PDF</a>
        </div>

        {link && qr && (
          <section className="mt-6 hidden items-center gap-5 rounded-3xl border border-line bg-white p-5 md:flex">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="UPI QR code" width={120} height={120} />
            <p className="text-sm text-ink-soft">Scan with any UPI app to pay {formatPaise(left)}. Amount and payee are filled in for you.</p>
          </section>
        )}
        <p className="mt-10 text-center text-sm text-ink-soft">Sent with <Link href="/" className="font-bold underline">Kolabo</Link>. Manage your creator deals</p>
      </main>

      {link && (
        <div className="fixed inset-x-0 bottom-0 border-t border-line bg-paper/95 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
          <a href={link} className="flex min-h-14 w-full items-center justify-center rounded-2xl bg-coral text-lg font-bold text-on-primary">Pay {formatPaise(left)} via UPI</a>
        </div>
      )}
    </div>
  );
}
