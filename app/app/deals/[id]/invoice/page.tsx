import { notFound } from "next/navigation";
import { InvoiceBuilder } from "@/components/app/invoice-builder";
import { dealFor, invoiceDoc } from "@/lib/app/data";
import { addDays, todayIST } from "@/lib/app/dates";
import { toInvoiceData } from "@/lib/app/invoice-data";
import { getViewer } from "@/lib/app/session";

export default async function InvoicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ id?: string }> }) {
  const viewer = await getViewer();
  if (!viewer) return null;
  const deal = await dealFor(viewer, (await params).id);
  if (!deal) notFound();
  const { supabase } = viewer;
  const wanted = (await searchParams).id;

  const [{ data: brand }, { data: ws }, { data: dl }, { data: drafts }] = await Promise.all([
    supabase.from("brands").select("name, phone, billing_address, gstin").eq("id", deal.brand_id).single(),
    supabase.from("workspaces").select("legal_name, address, gstin, upi_id").eq("id", deal.owner_workspace_id).single(),
    supabase.from("deliverables").select("type, title").eq("deal_id", deal.id).order("created_at"),
    supabase.from("invoices").select("id").eq("deal_id", deal.id).eq("status", "draft").order("created_at", { ascending: false }).limit(1),
  ]);
  const openId = wanted ?? drafts?.[0]?.id;
  const doc = openId ? await invoiceDoc(supabase, { id: openId }) : null;
  const existing = doc && doc.inv.deal_id === deal.id ? toInvoiceData(doc) : null;
  const today = todayIST();

  return (
    <InvoiceBuilder
      dealId={deal.id}
      brandPhone={brand?.phone ?? null}
      brandMissingAddress={!brand?.billing_address}
      dealTotalPaise={Number(deal.value_paise)}
      deliverables={(dl ?? []).map((d) => ({ type: d.type, title: d.title ?? "" }))}
      today={today}
      dueDefault={addDays(today, deal.payment_terms_days)}
      business={{ legal_name: ws?.legal_name ?? viewer.profile.display_name ?? "", address: ws?.address ?? "", gstin: ws?.gstin ?? "", upi_id: ws?.upi_id ?? "" }}
      hasPhone={!!viewer.profile.phone}
      existing={existing && doc ? { id: doc.inv.id, token: doc.inv.share_token, data: existing } : null}
      previewBase={{ creator: ws?.legal_name || viewer.profile.display_name || "", ws: { address: ws?.address ?? null, gstin: ws?.gstin ?? null, upi_id: ws?.upi_id ?? null }, brand: { name: brand?.name ?? "", billing_address: brand?.billing_address ?? null, gstin: brand?.gstin ?? null } }}
    />
  );
}
