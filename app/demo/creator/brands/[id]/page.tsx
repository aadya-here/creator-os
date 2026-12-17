import { notFound } from "next/navigation";
import { BrandDetail } from "@/components/app/lists";
import { brandPage } from "@/lib/demo/creator";

export default async function DemoBrand({ params }: { params: Promise<{ id: string }> }) {
  const p = brandPage((await params).id);
  if (!p) notFound();
  return <BrandDetail {...p} />;
}
