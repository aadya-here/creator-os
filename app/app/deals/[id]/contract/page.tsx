import { notFound } from "next/navigation";
import { ContractBuilder } from "@/components/app/contract-builder";
import { defaultClauses, type Clauses } from "@/lib/app/contract";
import { dealFor } from "@/lib/app/data";
import { getViewer } from "@/lib/app/session";

export default async function ContractPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await getViewer();
  if (!viewer) return null;
  const deal = await dealFor(viewer, (await params).id);
  if (!deal) notFound();
  const { supabase } = viewer;
  const [{ data: brand }, { data: ws }, { data: dl }, { data: contracts }] = await Promise.all([
    supabase.from("brands").select("name, phone, billing_address").eq("id", deal.brand_id).single(),
    supabase.from("workspaces").select("legal_name, address").eq("id", deal.owner_workspace_id).single(),
    supabase.from("deliverables").select("type, title, due_date").eq("deal_id", deal.id).order("created_at"),
    supabase.from("contracts").select("id, status, share_token, clauses").eq("deal_id", deal.id).order("created_at", { ascending: false }),
  ]);
  const latest = contracts?.[0];
  const fresh = defaultClauses({
    creatorName: ws?.legal_name || viewer.profile.display_name || "",
    creatorAddress: ws?.address ?? "",
    brandName: brand?.name ?? "",
    brandAddress: brand?.billing_address ?? "",
    amountPaise: Number(deal.value_paise),
    paymentTermsDays: deal.payment_terms_days,
    deliverables: (dl ?? []).map((d) => ({ type: d.type, title: d.title ?? "", due: d.due_date })),
  });
  const saved = latest && !(latest.clauses as Clauses).manual ? { ...fresh, ...(latest.clauses as Clauses) } : fresh;

  return (
    <ContractBuilder
      dealId={deal.id}
      brandPhone={brand?.phone ?? null}
      initial={saved}
      contract={latest ? { id: latest.id, status: latest.status, token: latest.share_token, manual: !!(latest.clauses as Clauses).manual } : null}
    />
  );
}
