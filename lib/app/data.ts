import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { getViewer } from "./session";
import type { StageRow } from "./stages";

export type Viewer = NonNullable<Awaited<ReturnType<typeof getViewer>>>;
export type Db = SupabaseClient;

export async function loadStages(db: Db, workspaceId: string): Promise<StageRow[]> {
  const { data, error } = await db.from("stages").select("id, key, custom_name, position, level, gate_field, is_hidden").eq("workspace_id", workspaceId).order("position");
  if (error) throw new Error(`stages: ${error.message}`);
  return data as StageRow[];
}

/** Deal row the viewer may act on (RLS decides), or null. */
export async function dealFor(v: Viewer, dealId: string) {
  if (!/^[0-9a-f-]{36}$/.test(dealId)) return null;
  const { data } = await v.supabase
    .from("deals")
    .select("id, owner_workspace_id, brand_id, stage_id, title, value_paise, status, payment_terms_days, notes, created_at, archived_at")
    .eq("id", dealId)
    .maybeSingle();
  return data;
}

/** Records a stage change in the deal's timeline. */
export async function logEvent(db: Db, e: { deal_id: string; deliverable_id?: string | null; from_stage_id?: string | null; to_stage_id?: string | null; skipped_gate?: boolean }) {
  await db.from("stage_events").insert({ skipped_gate: false, ...e });
}

/** A skipped gate stops being "missing info" once the thing it asked for exists. */
export async function resolveGate(db: Db, stages: StageRow[], dealId: string, gateField: string) {
  const ids = stages.filter((s) => s.gate_field === gateField).map((s) => s.id);
  if (!ids.length) return;
  await db.from("stage_events").update({ gate_resolved_at: new Date().toISOString() }).eq("deal_id", dealId).eq("skipped_gate", true).is("gate_resolved_at", null).in("to_stage_id", ids);
}

/* ───────── documents, for the signed-in views, PDFs and the brand's share pages ───────── */

export async function invoiceDoc(db: Db, by: { id?: string; token?: string }) {
  const q = db.from("invoices").select("*");
  const { data: inv } = await (by.id ? q.eq("id", by.id) : q.eq("share_token", by.token!)).maybeSingle();
  if (!inv) return null;
  const [{ data: ws }, { data: deal }, { data: pays }] = await Promise.all([
    db.from("workspaces").select("id, created_by, legal_name, address, gstin, pan_last4, upi_id, bank_name, bank_account, bank_ifsc, logo_url").eq("id", inv.issuer_workspace_id).maybeSingle(),
    db.from("deals").select("id, brand_id, title, payment_terms_days").eq("id", inv.deal_id).maybeSingle(),
    db.from("payments").select("id, amount_paise, received_on, method").eq("invoice_id", inv.id).order("received_on"),
  ]);
  const { data: brand } = deal ? await db.from("brands").select("id, name, billing_address, gstin").eq("id", deal.brand_id).maybeSingle() : { data: null };
  const creator = ws?.legal_name || (ws ? await creatorName(ws.created_by) : "");
  return { inv, ws, deal, brand, payments: pays ?? [], creator: creator as string };
}

export async function contractDoc(db: Db, by: { id?: string; token?: string }) {
  const q = db.from("contracts").select("*");
  const { data: contract } = await (by.id ? q.eq("id", by.id) : q.eq("share_token", by.token!)).maybeSingle();
  if (!contract) return null;
  const { data: deal } = await db.from("deals").select("id, owner_workspace_id, brand_id").eq("id", contract.deal_id).maybeSingle();
  const { data: ws } = deal ? await db.from("workspaces").select("id, created_by, legal_name").eq("id", deal.owner_workspace_id).maybeSingle() : { data: null };
  const creator = ws?.legal_name || (ws ? await creatorName(ws.created_by) : "");
  return { contract, deal, ws, creator: creator as string };
}

async function creatorName(userId: string | null) {
  if (!userId) return "";
  const { data } = await createAdminClient().from("profiles").select("display_name").eq("user_id", userId).maybeSingle();
  return data?.display_name ?? "";
}

export const isToken = (t: unknown): t is string => typeof t === "string" && /^[0-9a-f]{64}$/.test(t);
