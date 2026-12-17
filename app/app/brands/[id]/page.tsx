import { notFound } from "next/navigation";
import { BrandDetail } from "@/components/app/lists";
import { loadStages } from "@/lib/app/data";
import { daysBetween, toIso } from "@/lib/app/dates";
import { getViewer } from "@/lib/app/session";

export default async function BrandPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await getViewer();
  if (!viewer) return null;
  const { supabase } = viewer;
  const { data: brand } = await supabase.from("brands").select("id, name, contact_name, phone, email, gstin, billing_address, notes").eq("id", (await params).id).maybeSingle();
  if (!brand) notFound();
  const [{ data: deals }, stages] = await Promise.all([
    supabase.from("deals").select("id, title, value_paise, stage_id, status, created_at").eq("brand_id", brand.id).order("created_at", { ascending: false }),
    loadStages(supabase, viewer.workspaceId),
  ]);
  const ids = (deals ?? []).map((d) => d.id);
  const { data: invs } = ids.length ? await supabase.from("invoices").select("id, status, total_paise, due_date, sent_at").in("deal_id", ids).in("status", ["sent", "viewed", "paid"]) : { data: [] };
  const { data: pays } = invs?.length ? await supabase.from("payments").select("invoice_id, received_on").in("invoice_id", invs.map((i) => i.id)) : { data: [] };
  const today = toIso(new Date().toISOString());
  const gaps = (invs ?? []).filter((i) => i.status === "paid" && i.sent_at).map((i) => {
    const last = (pays ?? []).filter((p) => p.invoice_id === i.id).map((p) => p.received_on).sort().pop();
    return last ? daysBetween(toIso(i.sent_at!), last) : null;
  }).filter((n): n is number => n !== null);
  return (
    <BrandDetail
      brand={brand}
      deals={(deals ?? []).map((d) => ({ id: d.id, title: d.title, value: Number(d.value_paise), status: d.status, stage: stages.find((s) => s.id === d.stage_id)?.key ?? "" }))}
      billed={(invs ?? []).reduce((n, i) => n + Number(i.total_paise), 0)}
      avgDays={gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null}
      lateCount={(invs ?? []).filter((i) => i.status !== "paid" && !!i.due_date && i.due_date < today).length}
    />
  );
}
