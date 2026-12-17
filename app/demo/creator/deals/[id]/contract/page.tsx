import { notFound } from "next/navigation";
import { ContractBuilder } from "@/components/app/contract-builder";
import { defaultClauses } from "@/lib/app/contract";
import { creatorName, dealPage } from "@/lib/demo/creator";

export default async function DemoContract({ params }: { params: Promise<{ id: string }> }) {
  const p = dealPage((await params).id);
  if (!p) notFound();
  const initial = defaultClauses({
    creatorName,
    creatorAddress: "C-12, Vaishali Nagar, Jaipur 302021",
    brandName: p.brand.name,
    brandAddress: p.brand.billing_address ?? "",
    amountPaise: Number(p.deal.value_paise),
    paymentTermsDays: p.deal.payment_terms_days,
    deliverables: p.deliverables.map((d) => ({ type: d.type, title: d.title ?? "", due: d.due_date })),
  });
  const c = p.contracts[0];
  return <ContractBuilder dealId={p.deal.id} brandPhone={p.brand.phone} initial={initial} contract={c ? { id: c.id, status: c.status, token: c.share_token, manual: false } : null} />;
}
