import { ArchiveList } from "@/components/app/lists";
import { paidOnTime } from "@/lib/app/pay-speed";
import { getViewer } from "@/lib/app/session";

export default async function ArchivePage() {
  const viewer = await getViewer();
  if (!viewer) return null;
  const { supabase } = viewer;
  const { data } = await supabase.from("deals").select("id, title, value_paise, status, archived_at, created_at, brands(name)").neq("status", "active").order("archived_at", { ascending: false, nullsFirst: false });
  const ids = (data ?? []).map((d) => d.id);
  const { data: invs } = ids.length ? await supabase.from("invoices").select("id, deal_id, status, due_date").in("deal_id", ids).eq("status", "paid") : { data: [] };
  const invIds = (invs ?? []).map((i) => i.id);
  const { data: pays } = invIds.length ? await supabase.from("payments").select("invoice_id, received_on").in("invoice_id", invIds) : { data: [] };
  return (
    <ArchiveList
      rows={(data ?? []).map((d) => ({
        id: d.id, brand: (d.brands as unknown as { name: string } | null)?.name ?? "", title: d.title, value: Number(d.value_paise), stage: "", status: d.status, at: d.archived_at ?? d.created_at,
        onTime: paidOnTime((invs ?? []).filter((i) => i.deal_id === d.id), pays ?? []),
      }))}
    />
  );
}
