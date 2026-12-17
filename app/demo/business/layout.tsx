import type { Metadata } from "next";
import { BusinessDemo } from "@/components/demo/business";
import { businessPlan } from "@/lib/demo/teams";

export const metadata: Metadata = { title: "Kolabo demo · Business", robots: { index: false } };
export const dynamic = "force-dynamic"; // sample dates are relative to today

export default function BusinessDemoLayout({ children }: { children: React.ReactNode }) {
  return <BusinessDemo plan={businessPlan()}>{children}</BusinessDemo>;
}
