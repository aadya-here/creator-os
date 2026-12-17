import { Pipeline } from "@/components/app/pipeline";
import { todayIST } from "@/lib/app/dates";
import { board, stages } from "@/lib/demo/creator";

export default function DemoPipeline() {
  return <Pipeline deals={board()} stages={stages} today={todayIST()} />;
}
