import { NotificationList } from "@/components/app/lists";
import { demoData } from "@/lib/demo/creator";

export default function DemoNotifications() {
  return <NotificationList notes={demoData().notes} />;
}
