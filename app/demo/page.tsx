import type { Metadata } from "next";
import { DemoPicker } from "@/components/demo/picker";

export const metadata: Metadata = {
  title: "Kolabo demo",
  description: "See Kolabo with sample data: as a creator, an agency or a business.",
};

export default function DemoPage() {
  return <DemoPicker />;
}
