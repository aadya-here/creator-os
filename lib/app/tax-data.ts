import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { TaxInvoice, TaxPayment } from "./tax";

/** Invoices this workspace issued and the payments against them, read with the person's own client (RLS applies). */
export async function loadTaxData(supabase: SupabaseClient, workspaceId: string) {
  const [{ data: ws }, { data: invs }, { data: pays }] = await Promise.all([
    supabase.from("workspaces").select("name, legal_name").eq("id", workspaceId).maybeSingle(),
    supabase.from("invoices").select("number, date, status, subtotal_paise, gst_paise, tds_paise, total_paise, deals!inner(brands(name))").eq("issuer_workspace_id", workspaceId).not("number", "is", null),
    supabase.from("payments").select("amount_paise, received_on, invoices!inner(issuer_workspace_id)").eq("invoices.issuer_workspace_id", workspaceId),
  ]);
  const invoices: TaxInvoice[] = (invs ?? []).map((i) => ({
    number: i.number, date: i.date, status: i.status,
    brand: (i.deals as unknown as { brands: { name: string } | null }).brands?.name ?? "",
    subtotal: Number(i.subtotal_paise), gst: Number(i.gst_paise), tds: Number(i.tds_paise), total: Number(i.total_paise),
  }));
  const payments: TaxPayment[] = (pays ?? []).map((p) => ({ received_on: p.received_on, amount: Number(p.amount_paise) }));
  return { name: (ws?.legal_name || ws?.name || "") as string, invoices, payments };
}
