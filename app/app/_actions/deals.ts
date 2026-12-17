"use server";

import { revalidatePath } from "next/cache";
import { dealFor, loadStages, logEvent, resolveGate } from "@/lib/app/data";
import { rupeesToPaise } from "@/lib/app/money";
import { getViewer } from "@/lib/app/session";
import { gateOf, planMove, sequence, type GateKind, type StageRow } from "@/lib/app/stages";
import { createAdminClient } from "@/lib/supabase/admin";

// Every action re-checks the session; row-level security then limits what the signed-in person can touch.

export type Res = { ok: true } | { ok: false; error: string; needs?: GateKind; toId?: string };
const fail = (error: string): Res => ({ ok: false, error });
const DELIVERABLE_TYPES = ["reel", "story", "post", "video", "short", "other"];
const isUrl = (s: string) => /^https?:\/\/\S+$/i.test(s);

export type GateInput = { skip?: boolean; types?: string[]; contract?: "sent"; script?: string; url?: string };

type D = { id: string; stage_id: string | null; script_text: string | null; script_url: string | null; raw_url: string | null; draft_url: string | null; post_url: string | null };
const COLS = "id, stage_id, script_text, script_url, raw_url, draft_url, post_url";

/** Is what this stage asks for already there? Then no question is needed. */
async function satisfied(kind: GateKind, dealId: string, targets: D[], count: number, db: ReturnType<typeof createAdminClient>) {
  switch (kind) {
    case "deliverables": return count > 0;
    case "contract": {
      const { count: n } = await db.from("contracts").select("id", { count: "exact", head: true }).eq("deal_id", dealId).neq("status", "draft");
      return (n ?? 0) > 0;
    }
    case "script": return targets.every((d) => d.script_text || d.script_url);
    case "raw": return targets.every((d) => d.raw_url);
    case "draft": return targets.every((d) => d.draft_url);
    case "post": return targets.every((d) => d.post_url);
    default: return false;
  }
}

/** Saves what the person typed into the sheet. Returns true if something real was saved. */
async function applyGate(kind: GateKind, input: GateInput, ctx: { dealId: string; workspaceId: string; targets: D[]; stages: StageRow[] }) {
  const { supabase } = (await getViewer())!;
  const ids = ctx.targets.map((d) => d.id);
  const url = input.url?.trim() ?? "";
  const set = async (patch: Record<string, string>) => ids.length && (await supabase.from("deliverables").update(patch).in("id", ids)).error === null;
  switch (kind) {
    case "deliverables": {
      const types = (input.types ?? []).filter((t) => DELIVERABLE_TYPES.includes(t)).slice(0, 20);
      if (!types.length) return false;
      const { error } = await supabase.from("deliverables").insert(types.map((type) => ({ deal_id: ctx.dealId, workspace_id: ctx.workspaceId, type })));
      if (!error) await resolveGate(supabase, ctx.stages, ctx.dealId, "amount_deliverables");
      return !error;
    }
    case "contract": {
      if (input.contract !== "sent") return false;
      const { error } = await createAdminClient().from("contracts").insert({ deal_id: ctx.dealId, clauses: { manual: true }, status: "sent", sent_at: new Date().toISOString() });
      if (!error) await resolveGate(supabase, ctx.stages, ctx.dealId, "contract");
      return !error;
    }
    case "script": {
      const text = input.script?.trim() ?? "";
      if (!text) return false;
      const ok = await set(isUrl(text) ? { script_url: text } : { script_text: text.slice(0, 20000) });
      if (ok) await resolveGate(supabase, ctx.stages, ctx.dealId, "script");
      return !!ok;
    }
    case "raw":
    case "draft":
    case "post": {
      if (!isUrl(url)) return false;
      const col = { raw: "raw_url", draft: "draft_url", post: "post_url" }[kind];
      const ok = await set({ [col]: url });
      if (ok) await resolveGate(supabase, ctx.stages, ctx.dealId, col);
      return !!ok;
    }
    default: return false;
  }
}

/** "Move to next stage" for a deal. First call with no input: if a question is due, it comes back as `needs`. */
export async function moveDeal(dealId: string, input?: GateInput): Promise<Res> {
  const v = await getViewer();
  if (!v) return fail("server");
  const deal = await dealFor(v, dealId);
  if (!deal || deal.status !== "active") return fail("not_found");

  const [stages, { data: dl }] = await Promise.all([loadStages(v.supabase, deal.owner_workspace_id), v.supabase.from("deliverables").select(COLS).eq("deal_id", dealId)]);
  const list = (dl ?? []) as D[];
  const plan = planMove(stages, deal.stage_id, list);
  if (plan.type === "done") return fail("already_done");

  const gate = gateOf(plan.to);
  if (gate === "payment" || plan.to.key === "payment_received") return { ok: false, error: "needs_payment", needs: "payment", toId: plan.to.id };

  const targets = plan.type === "deliverables" ? list.filter((d) => plan.ids.includes(d.id)) : list;
  const admin = createAdminClient();
  let skipped = false;
  if (gate && !(await satisfied(gate, dealId, targets, list.length, admin))) {
    if (!input) return { ok: false, error: "needs_gate", needs: gate, toId: plan.to.id };
    const saved = input.skip ? false : await applyGate(gate, input, { dealId, workspaceId: deal.owner_workspace_id, targets, stages });
    skipped = !saved;
  }

  const t = plan.to.id;
  if (plan.type === "deal") {
    const { error } = await v.supabase.from("deals").update({ stage_id: t }).eq("id", dealId);
    if (error) return fail("server");
    await logEvent(v.supabase, { deal_id: dealId, from_stage_id: deal.stage_id, to_stage_id: t, skipped_gate: skipped });
  } else {
    // re-read: the gate may have just created deliverables that should start with the rest
    const { data: now } = await v.supabase.from("deliverables").select("id, stage_id").eq("deal_id", dealId);
    const ids = plan.ids.length ? plan.ids : (now ?? []).filter((d) => !d.stage_id).map((d) => d.id);
    const { error } = await v.supabase.from("deliverables").update({ stage_id: t }).in("id", ids);
    if (error) return fail("server");
    const from = new Map(list.map((d) => [d.id, d.stage_id]));
    for (const id of ids) await logEvent(v.supabase, { deal_id: dealId, deliverable_id: id, from_stage_id: from.get(id) ?? null, to_stage_id: t, skipped_gate: skipped });
  }
  revalidatePath("/app");
  return { ok: true };
}

/** Moves a single deliverable to its next stage. */
export async function moveDeliverable(deliverableId: string, input?: GateInput): Promise<Res> {
  const v = await getViewer();
  if (!v) return fail("server");
  const { data: d } = await v.supabase.from("deliverables").select(`deal_id, workspace_id, ${COLS}`).eq("id", deliverableId).maybeSingle();
  if (!d) return fail("not_found");
  const deal = await dealFor(v, d.deal_id as unknown as string);
  if (!deal || deal.status !== "active") return fail("not_found");

  const stages = await loadStages(v.supabase, deal.owner_workspace_id);
  const { work } = sequence(stages);
  const cur = stages.find((s) => s.id === (d as unknown as D).stage_id);
  const next = work.find((s) => !cur || s.position > cur.position);
  if (!next) return fail("already_done");

  const row = d as unknown as D;
  const gate = gateOf(next);
  let skipped = false;
  if (gate && !(await satisfied(gate, deal.id, [row], 1, createAdminClient()))) {
    if (!input) return { ok: false, error: "needs_gate", needs: gate, toId: next.id };
    const saved = input.skip ? false : await applyGate(gate, input, { dealId: deal.id, workspaceId: deal.owner_workspace_id, targets: [row], stages });
    skipped = !saved;
  }
  const { error } = await v.supabase.from("deliverables").update({ stage_id: next.id }).eq("id", deliverableId);
  if (error) return fail("server");
  await logEvent(v.supabase, { deal_id: deal.id, deliverable_id: deliverableId, from_stage_id: cur?.id ?? null, to_stage_id: next.id, skipped_gate: skipped });
  revalidatePath(`/app/deals/${deal.id}`);
  return { ok: true };
}

/** "Revision requested": stays in Draft and counts up; the brand's note, if given, goes in the revision log. */
export async function requestRevision(deliverableId: string, note?: string): Promise<Res> {
  const v = await getViewer();
  if (!v) return fail("server");
  const text = String(note ?? "").trim().slice(0, 1000);
  const { data } = await v.supabase.from("deliverables").select("revision_count, deal_id").eq("id", deliverableId).maybeSingle();
  if (!data) return fail("not_found");
  const { error } = await v.supabase.from("deliverables").update({ revision_count: data.revision_count + 1 }).eq("id", deliverableId);
  if (error) return fail("server");
  if (text) {
    const { error: logError } = await v.supabase.from("deliverable_revisions").insert({ deliverable_id: deliverableId, deal_id: data.deal_id, note: text });
    if (logError) return fail("server");
  }
  revalidatePath(`/app/deals/${data.deal_id}`);
  return { ok: true };
}

export async function addDeliverables(dealId: string, types: string[]): Promise<Res> {
  const v = await getViewer();
  const deal = v && (await dealFor(v, dealId));
  if (!v || !deal) return fail("not_found");
  const clean = types.filter((t) => DELIVERABLE_TYPES.includes(t)).slice(0, 20);
  if (!clean.length) return fail("server");
  const { error } = await v.supabase.from("deliverables").insert(clean.map((type) => ({ deal_id: dealId, workspace_id: deal.owner_workspace_id, type })));
  if (error) return fail("server");
  await resolveGate(v.supabase, await loadStages(v.supabase, deal.owner_workspace_id), dealId, "amount_deliverables");
  revalidatePath(`/app/deals/${dealId}`);
  return { ok: true };
}

export type DeliverablePatch = Partial<{ title: string; type: string; due_date: string | null; shoot_date: string | null; script_text: string; script_url: string; raw_url: string; draft_url: string; post_url: string }>;
const LINK_GATE: Record<string, string> = { script_text: "script", script_url: "script", raw_url: "raw_url", draft_url: "draft_url", post_url: "post_url" };

export async function updateDeliverable(id: string, patch: DeliverablePatch): Promise<Res> {
  const v = await getViewer();
  if (!v) return fail("server");
  const clean: Record<string, string | null> = {};
  for (const [k, val] of Object.entries(patch)) {
    if (k === "type") { if (DELIVERABLE_TYPES.includes(val as string)) clean.type = val as string; continue; }
    if (k === "due_date" || k === "shoot_date") { clean[k] = val && /^\d{4}-\d{2}-\d{2}$/.test(val) ? val : null; continue; }
    if (k.endsWith("_url")) { const s = String(val ?? "").trim(); if (s && !isUrl(s)) return fail("bad_url"); clean[k] = s || null; continue; }
    if (k === "title" || k === "script_text") clean[k] = String(val ?? "").trim().slice(0, k === "title" ? 120 : 20000) || null;
  }
  if (!Object.keys(clean).length) return { ok: true };
  const { data, error } = await v.supabase.from("deliverables").update(clean).eq("id", id).select("deal_id, workspace_id").maybeSingle();
  if (error || !data) return fail("server");
  for (const k of Object.keys(clean)) if (clean[k] && LINK_GATE[k]) await resolveGate(v.supabase, await loadStages(v.supabase, data.workspace_id), data.deal_id, LINK_GATE[k]);
  revalidatePath(`/app/deals/${data.deal_id}`);
  return { ok: true };
}

export async function deleteDeliverable(id: string): Promise<Res> {
  const v = await getViewer();
  if (!v) return fail("server");
  const { data } = await v.supabase.from("deliverables").delete().eq("id", id).select("deal_id").maybeSingle();
  if (data) revalidatePath(`/app/deals/${data.deal_id}`);
  return data ? { ok: true } : fail("not_found");
}

export async function updateDeal(dealId: string, patch: { title?: string; amount?: string; notes?: string; paymentTermsDays?: number }): Promise<Res> {
  const v = await getViewer();
  const deal = v && (await dealFor(v, dealId));
  if (!v || !deal) return fail("not_found");
  const clean: Record<string, unknown> = {};
  if (patch.title !== undefined) clean.title = patch.title.trim().slice(0, 120) || null;
  if (patch.notes !== undefined) clean.notes = patch.notes.trim().slice(0, 5000) || null;
  if (patch.amount !== undefined) { const p = rupeesToPaise(patch.amount); if (p === null) return fail("amount"); clean.value_paise = p; }
  if (patch.paymentTermsDays !== undefined) clean.payment_terms_days = Math.min(365, Math.max(0, Math.round(patch.paymentTermsDays)));
  const { error } = await v.supabase.from("deals").update(clean).eq("id", dealId);
  revalidatePath(`/app/deals/${dealId}`);
  return error ? fail("server") : { ok: true };
}

export async function cancelDeal(dealId: string): Promise<Res> {
  const v = await getViewer();
  const deal = v && (await dealFor(v, dealId));
  if (!v || !deal) return fail("not_found");
  const { error } = await v.supabase.from("deals").update({ status: "cancelled", archived_at: new Date().toISOString() }).eq("id", dealId);
  revalidatePath("/app");
  return error ? fail("server") : { ok: true };
}

export type BrandPatch = { name?: string; contact_name?: string; phone?: string; email?: string; gstin?: string; billing_address?: string; notes?: string };
export async function updateBrand(brandId: string, patch: BrandPatch): Promise<Res> {
  const v = await getViewer();
  if (!v) return fail("server");
  const clean: Record<string, string | null> = {};
  for (const [k, raw] of Object.entries(patch)) {
    const s = String(raw ?? "").trim();
    if (k === "name") { if (!s) return fail("brand"); clean.name = s.slice(0, 120); }
    else if (k === "phone") { const d = s.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, ""); if (s && !/^\d{10}$/.test(d)) return fail("invalid_phone"); clean.phone = d || null; }
    else if (k === "email") { if (s && !/^\S+@\S+\.\S+$/.test(s)) return fail("bad_email"); clean.email = s || null; }
    else if (k === "gstin") { const g = s.toUpperCase(); if (g && !/^[0-9]{2}[A-Z0-9]{13}$/.test(g)) return fail("bad_gstin"); clean.gstin = g || null; }
    else if (["contact_name", "billing_address", "notes"].includes(k)) clean[k] = s.slice(0, 1000) || null;
  }
  const { error } = await v.supabase.from("brands").update(clean).eq("id", brandId);
  if (error) return fail(error.code === "23505" ? "brand_exists" : "server");
  revalidatePath("/app", "layout");
  return { ok: true };
}
