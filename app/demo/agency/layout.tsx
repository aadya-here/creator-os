import type { Metadata } from "next";
import { AgencyDemo } from "@/components/demo/agency";
import { agencyPlan } from "@/lib/demo/teams";

export const metadata: Metadata = { title: "Kolabo demo · Agency", robots: { index: false } };
export const dynamic = "force-dynamic"; // sample dates are relative to today

export default function AgencyDemoLayout({ children }: { children: React.ReactNode }) {
  return <AgencyDemo plan={agencyPlan()}>{children}</AgencyDemo>;
}
