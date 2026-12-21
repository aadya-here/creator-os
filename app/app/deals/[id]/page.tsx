import { notFound } from "next/navigation";
import { DealDetail } from "@/components/app/deal-detail";
import { dealFor, loadStages } from "@/lib/app/data";
import { daysBetween, todayIST, toIso } from "@/lib/app/dates";
import { getViewer } from "@/lib/app/session";

export default async function DealPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await getViewer();
  if (!viewer) return null;
  const deal = await dealFor(viewer, (await params).id);
  if (!deal) notFound();
  const { supabase } = viewer;

  const [stages, brand, dl, ev, ct, inv, board, rev, blk] = await Promise.all([
    loadStages(supabase, deal.owner_workspace_id),
    supabase.from("brands").select("id, name, contact_name, phone, email, gstin, billing_address, notes").eq("id", deal.brand_id).single(),
    supabase.from("deliverables").select("id, type, title, stage_id, due_date, shoot_date, revision_count, script_text, script_url, raw_url, draft_url, post_url").eq("deal_id", deal.id).order("created_at"),
    supabase.from("stage_events").select("id, deliverable_id, to_stage_id, skipped_gate, gate_resolved_at, at").eq("deal_id", deal.id).order("at", { ascending: false }).limit(60),
    supabase.from("contracts").select("id, status, share_token, sent_at, viewed_at, created_at").eq("deal_id", deal.id).order("created_at", { ascending: false }),
    supabase.from("invoices").select("id, number, status, due_date, total_paise, tds_paise, share_token, created_at").eq("deal_id", deal.id).order("created_at", { ascending: false }),
    supabase.from("deal_board").select("stage_id, deliverables_total, deliverables_approved").eq("id", deal.id).single(),
    supabase.from("deliverable_revisions").select("id, deliverable_id, note, created_at").eq("deal_id", deal.id).order("created_at", { ascending: false }),
    supabase.from("calendar_blocks").select("date, note").eq("workspace_id", viewer.workspaceId).gte("date", todayIST()).order("date"),
  ]);
  const deliverables = (dl.data ?? []).map((d) => ({ ...d, revisions: (rev.data ?? []).filter((r) => r.deliverable_id === d.id) }));
  const ids = (inv.data ?? []).map((i) => i.id);
  const { data: pays } = ids.length ? await supabase.from("payments").select("invoice_id, amount_paise").in("invoice_id", ids) : { data: [] };
  const invoices = (inv.data ?? []).map((i) => ({ ...i, paid_paise: (pays ?? []).filter((p) => p.invoice_id === i.id).reduce((n, p) => n + Number(p.amount_paise), 0) }));

  return (
    <DealDetail
      deal={deal}
      shownStageId={board.data?.stage_id ?? deal.stage_id}
      brand={brand.data!}
      stages={stages}
      deliverables={deliverables}
      events={ev.data ?? []}
      contracts={ct.data ?? []}
      invoices={invoices}
      today={todayIST()}
      blocks={blk.data ?? []}
      undoable={deal.status === "archived" && !!deal.archived_at && daysBetween(toIso(deal.archived_at), todayIST()) < 7}
    />
  );
}
