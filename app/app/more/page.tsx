import { More } from "@/components/app/more";
import { getViewer } from "@/lib/app/session";

export default async function MorePage() {
  const viewer = await getViewer();
  if (!viewer) return null;
  return <More name={viewer.profile.display_name ?? ""} phone={viewer.profile.phone} />;
}
