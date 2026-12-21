import { renderToBuffer } from "@react-pdf/renderer";
import { getAccount } from "@/lib/app/session";
import { TaxPdf } from "@/lib/app/pdf";
import { loadTaxData } from "@/lib/app/tax-data";
import { isFy, summarize, toCsv } from "@/lib/app/tax";

export const runtime = "nodejs";

/** The signed-in creator's tax summary for one financial year: ?format=csv (opens in Excel) or ?format=pdf. Read through RLS. */
export async function GET(req: Request, { params }: { params: Promise<{ fy: string }> }) {
  const { fy } = await params;
  const format = new URL(req.url).searchParams.get("format");
  if (!isFy(fy) || (format !== "csv" && format !== "pdf")) return new Response("Not found", { status: 404 });
  const account = await getAccount();
  if (!account?.workspaceId) return new Response("Sign in first", { status: 401 });

  const { name, invoices, payments } = await loadTaxData(account.supabase, account.workspaceId);
  const summary = summarize(fy, invoices, payments);
  const file = `kolabo-tax-summary-FY${fy}`;
  const headers = { "cache-control": "private, no-store", "x-robots-tag": "noindex" };
  if (format === "csv") {
    return new Response(toCsv(summary, name), { headers: { ...headers, "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${file}.csv"` } });
  }
  const pdf = await renderToBuffer(<TaxPdf t={summary} name={name} />);
  return new Response(new Uint8Array(pdf), { headers: { ...headers, "content-type": "application/pdf", "content-disposition": `attachment; filename="${file}.pdf"` } });
}
