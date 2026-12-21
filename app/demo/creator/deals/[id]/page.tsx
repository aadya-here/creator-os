import { notFound } from "next/navigation";
import { DealDetail } from "@/components/app/deal-detail";
import { dealPage } from "@/lib/demo/creator";

export default async function DemoDeal({ params }: { params: Promise<{ id: string }> }) {
  const p = dealPage((await params).id);
  if (!p) notFound();
  return <DealDetail {...p} />;
}
