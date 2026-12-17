import type { Metadata } from "next";
import { CreatorDemo } from "@/components/demo/creator-demo";
import { demoData } from "@/lib/demo/creator";

export const metadata: Metadata = { title: "Kolabo demo · Creator", robots: { index: false } };
export const dynamic = "force-dynamic"; // sample dates are relative to today

export default function CreatorDemoLayout({ children }: { children: React.ReactNode }) {
  return <CreatorDemo unread={demoData().notes.filter((n) => !n.read_at).length}>{children}</CreatorDemo>;
}
