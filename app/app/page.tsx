import { redirect } from "next/navigation";
import { Pipeline, type BoardDeal } from "@/components/app/pipeline";
import { loadStages } from "@/lib/app/data";
import { getViewer } from "@/lib/app/session";

export default async function PipelinePage({ searchParams }: { searchParams: Promise<{ added?: string }> }) {
  const viewer = await getViewer();
  if (!viewer) return null;
  if (!viewer.profile.onboarded_at) redirect("/app/onboarding");

  const { data, error } = await viewer.supabase
    .from("deal_board")
    .select("id, brand_name, value_paise, stage_id, stage_key, stage_name, stage_position, deliverables_total, deliverables_approved, next_due_date, missing_info")
    .eq("owner_workspace_id", viewer.workspaceId)
    .eq("status", "active")
    .order("stage_position")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`pipeline: ${error.message}`);

  const stages = await loadStages(viewer.supabase, viewer.workspaceId);
  const unread = (await viewer.supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null)).count ?? 0;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  return <Pipeline deals={data as BoardDeal[]} stages={stages} today={today} added={(await searchParams).added} unread={unread} />;
}
