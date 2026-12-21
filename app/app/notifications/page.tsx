import { NotificationList } from "@/components/app/lists";
import { getViewer } from "@/lib/app/session";

export default async function NotificationsPage() {
  const viewer = await getViewer();
  if (!viewer) return null;
  const { data } = await viewer.supabase.from("notifications").select("id, kind, payload, created_at, read_at").order("created_at", { ascending: false }).limit(50);
  return <NotificationList notes={(data ?? []) as never} />;
}
