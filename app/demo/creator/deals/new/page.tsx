import { NewDeal } from "@/components/app/new-deal";
import { demoData } from "@/lib/demo/creator";

export default function DemoNewDeal() {
  return <NewDeal userId="demo" brands={demoData().brands.map((b) => b.name)} />;
}
