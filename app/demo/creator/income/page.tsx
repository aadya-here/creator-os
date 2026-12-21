import { IncomeView } from "@/components/app/income";
import { income } from "@/lib/demo/creator";

export default function DemoIncome() {
  return <IncomeView d={income()} />;
}
