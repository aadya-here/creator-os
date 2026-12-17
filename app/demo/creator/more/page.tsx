import { More } from "@/components/app/more";
import { creatorName } from "@/lib/demo/creator";

export default function DemoMore() {
  return <More name={creatorName} phone="9876543210" />;
}
