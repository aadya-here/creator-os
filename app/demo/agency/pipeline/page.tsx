import { Pipeline } from "@/components/app/pipeline";
import { todayIST } from "@/lib/app/dates";
import { stages } from "@/lib/demo/creator";
import { agencyBoard } from "@/lib/demo/teams";

export default function Page() {
  return <Pipeline deals={agencyBoard()} stages={stages} today={todayIST()} />;
}
