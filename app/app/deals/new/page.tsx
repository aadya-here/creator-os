import { NewDeal } from "@/components/app/new-deal";
import { getViewer } from "@/lib/app/session";

export default async function NewDealPage() {
  const viewer = await getViewer();
  if (!viewer) return null;
  const { data } = await viewer.supabase.from("brands").select("name").eq("workspace_id", viewer.workspaceId).order("name").limit(200);
  return <NewDeal userId={viewer.userId} brands={(data ?? []).map((b) => b.name as string)} />;
}
