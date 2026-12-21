import { CalendarView, type CalItem } from "@/components/app/calendar";
import { todayIST } from "@/lib/app/dates";
import { getViewer } from "@/lib/app/session";

export default async function CalendarPage() {
  const viewer = await getViewer();
  if (!viewer) return null;
  const { supabase } = viewer;
  const [{ data: dl }, { data: inv }, { data: brands }, { data: blocks }] = await Promise.all([
    supabase.from("deliverables").select("id, deal_id, type, title, shoot_date, due_date, deals!inner(brand_id, status)").eq("deals.status", "active"),
    supabase.from("invoices").select("id, deal_id, number, due_date, deals!inner(brand_id)").in("status", ["sent", "viewed"]),
    supabase.from("brands").select("id, name").order("created_at"),
    supabase.from("calendar_blocks").select("date, note").eq("workspace_id", viewer.workspaceId).order("date"),
  ]);
  const idx = new Map((brands ?? []).map((b, i) => [b.id, { name: b.name, i }]));
  const items: CalItem[] = [];
  for (const d of dl ?? []) {
    const b = idx.get((d.deals as unknown as { brand_id: string }).brand_id);
    const label = d.title || d.type;
    if (d.shoot_date) items.push({ id: `s${d.id}`, dealId: d.deal_id, date: d.shoot_date, kind: "shoot", label, brand: b?.name ?? "", color: b?.i ?? 0 });
    if (d.due_date) items.push({ id: `d${d.id}`, dealId: d.deal_id, date: d.due_date, kind: "due", label, brand: b?.name ?? "", color: b?.i ?? 0 });
  }
  for (const i of inv ?? []) {
    const b = idx.get((i.deals as unknown as { brand_id: string }).brand_id);
    if (i.due_date) items.push({ id: `i${i.id}`, dealId: i.deal_id, date: i.due_date, kind: "invoice", label: i.number ?? "", brand: b?.name ?? "", color: b?.i ?? 0 });
  }
  return <CalendarView items={items} today={todayIST()} blocks={blocks ?? []} />;
}
