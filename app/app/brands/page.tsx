import { BrandsList } from "@/components/app/lists";
import { getViewer } from "@/lib/app/session";

export default async function BrandsPage() {
  const viewer = await getViewer();
  if (!viewer) return null;
  const { supabase } = viewer;
  const [{ data: brands }, { data: deals }, { data: invs }] = await Promise.all([
    supabase.from("brands").select("id, name, contact_name").order("name"),
    supabase.from("deals").select("id, brand_id"),
    supabase.from("invoices").select("deal_id, status, total_paise, due_date").in("status", ["sent", "viewed", "paid"]),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const rows = (brands ?? []).map((b) => {
    const ids = new Set((deals ?? []).filter((d) => d.brand_id === b.id).map((d) => d.id));
    const mine = (invs ?? []).filter((i) => ids.has(i.deal_id));
    return { id: b.id, name: b.name, contact: b.contact_name, deals: ids.size, billed: mine.reduce((n, i) => n + Number(i.total_paise), 0), late: mine.some((i) => i.status !== "paid" && !!i.due_date && i.due_date < today) };
  });
  return <BrandsList rows={rows} />;
}
