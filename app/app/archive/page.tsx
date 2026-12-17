import { ArchiveList } from "@/components/app/lists";
import { getViewer } from "@/lib/app/session";

export default async function ArchivePage() {
  const viewer = await getViewer();
  if (!viewer) return null;
  const { data } = await viewer.supabase.from("deals").select("id, title, value_paise, status, archived_at, created_at, brands(name)").neq("status", "active").order("archived_at", { ascending: false, nullsFirst: false });
  return <ArchiveList rows={(data ?? []).map((d) => ({ id: d.id, brand: (d.brands as unknown as { name: string } | null)?.name ?? "", title: d.title, value: Number(d.value_paise), stage: "", status: d.status, at: d.archived_at ?? d.created_at }))} />;
}
