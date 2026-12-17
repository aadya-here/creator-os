import { BrandsList } from "@/components/app/lists";
import { todayIST, toIso } from "@/lib/app/dates";
import { average, payDays, speedOf } from "@/lib/app/pay-speed";
import { getViewer } from "@/lib/app/session";

export default async function BrandsPage() {
  const viewer = await getViewer();
  if (!viewer) return null;
  const { supabase } = viewer;
  const [{ data: brands }, { data: deals }, { data: invs }] = await Promise.all([
    supabase.from("brands").select("id, name, contact_name").order("name"),
    supabase.from("deals").select("id, brand_id"),
    supabase.from("invoices").select("id, deal_id, status, total_paise, due_date, sent_at").in("status", ["sent", "viewed", "paid"]),
  ]);
  const paidIds = (invs ?? []).filter((i) => i.status === "paid").map((i) => i.id);
  const { data: pays } = paidIds.length ? await supabase.from("payments").select("invoice_id, received_on").in("invoice_id", paidIds) : { data: [] };
  const today = todayIST();
  const rows = (brands ?? []).map((b) => {
    const ids = new Set((deals ?? []).filter((d) => d.brand_id === b.id).map((d) => d.id));
    const mine = (invs ?? []).filter((i) => ids.has(i.deal_id));
    const late = mine.some((i) => i.status !== "paid" && !!i.due_date && i.due_date < today);
    const avgDays = average(payDays(mine.map((i) => ({ id: i.id, status: i.status, sent_on: i.sent_at ? toIso(i.sent_at) : null })), pays ?? []).map((x) => x.days));
    return { id: b.id, name: b.name, contact: b.contact_name, deals: ids.size, billed: mine.reduce((n, i) => n + Number(i.total_paise), 0), late, avgDays, speed: speedOf(avgDays, late) };
  });
  return <BrandsList rows={rows} />;
}
