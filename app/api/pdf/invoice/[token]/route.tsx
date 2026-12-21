import { renderToBuffer } from "@react-pdf/renderer";
import QRCode from "qrcode";
import { invoiceDoc, isToken } from "@/lib/app/data";
import { upiLink } from "@/lib/app/invoice";
import { toInvoiceData } from "@/lib/app/invoice-data";
import { InvoicePdf } from "@/lib/app/pdf";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/** Anyone holding the unguessable link may download the PDF (that is how the brand gets it). */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isToken(token)) return new Response("Not found", { status: 404 });
  const doc = await invoiceDoc(createAdminClient(), { token });
  if (!doc) return new Response("Not found", { status: 404 });

  const d = toInvoiceData(doc);
  const qr = d.ws.upi_id && d.number ? await QRCode.toDataURL(upiLink({ upi: d.ws.upi_id, name: d.creator, amountPaise: Math.max(0, d.payable - d.paid), note: `Invoice ${d.number}` }), { margin: 1, width: 240 }) : undefined;
  const pdf = await renderToBuffer(<InvoicePdf d={d} qr={qr} />);
  const name = (d.number ?? "invoice-draft").replace(/[^A-Za-z0-9-]+/g, "-");
  return new Response(new Uint8Array(pdf), { headers: { "content-type": "application/pdf", "content-disposition": `inline; filename="${name}.pdf"`, "cache-control": "private, no-store", "x-robots-tag": "noindex" } });
}
