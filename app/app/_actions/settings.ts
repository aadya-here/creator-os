"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { loadStages } from "@/lib/app/data";
import { GSTIN, IFSC, UPI_ID } from "@/lib/app/invoice";
import { PREFS } from "@/lib/app/push";
import { getViewer } from "@/lib/app/session";
import { DEFAULT_ORDER, REQUIRED_KEYS, type StageRow } from "@/lib/app/stages";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type Res = { ok: true } | { ok: false; error: string };
const fail = (error: string): Res => ({ ok: false, error });
const clip = (s: unknown, n: number) => String(s ?? "").trim().slice(0, n);

/* ───────── calendar: block a shoot day ───────── */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function blockDay(date: string, note?: string): Promise<Res> {
  const v = await getViewer();
  if (!v) return fail("server");
  if (!ISO_DATE.test(date) || Number.isNaN(Date.parse(date))) return fail("date");
  const { error } = await v.supabase.from("calendar_blocks").insert({ workspace_id: v.workspaceId, date, note: clip(note, 200) || null });
  // already blocked counts as done
  if (error && error.code !== "23505") return fail("server");
  revalidatePath("/app/calendar");
  return { ok: true };
}

export async function unblockDay(date: string): Promise<Res> {
  const v = await getViewer();
  if (!v) return fail("server");
  if (!ISO_DATE.test(date)) return fail("date");
  const { error } = await v.supabase.from("calendar_blocks").delete().eq("workspace_id", v.workspaceId).eq("date", date);
  if (error) return fail("server");
  revalidatePath("/app/calendar");
  return { ok: true };
}

/* ───────── business details ───────── */

export type Business = { legal_name: string; address: string; gstin: string; pan_last4: string; upi_id: string; bank_name: string; bank_account: string; bank_ifsc: string };

export async function saveBusiness(b: Business): Promise<Res> {
  const v = await getViewer();
  if (!v) return fail("server");
  const gstin = clip(b.gstin, 15).toUpperCase(), ifsc = clip(b.bank_ifsc, 11).toUpperCase(), upi = clip(b.upi_id, 100), pan = clip(b.pan_last4, 4).toUpperCase();
  if (gstin && !GSTIN.test(gstin)) return fail("bad_gstin");
  if (upi && !UPI_ID.test(upi)) return fail("bad_upi");
  if (ifsc && !IFSC.test(ifsc)) return fail("bad_ifsc");
  if (pan && !/^[0-9A-Z]{4}$/.test(pan)) return fail("bad_pan");
  const { error } = await v.supabase.from("workspaces").update({
    legal_name: clip(b.legal_name, 120) || null, address: clip(b.address, 400) || null, gstin: gstin || null, pan_last4: pan || null,
    upi_id: upi || null, bank_name: clip(b.bank_name, 80) || null, bank_account: clip(b.bank_account, 30) || null, bank_ifsc: ifsc || null,
  }).eq("id", v.workspaceId);
  revalidatePath("/app", "layout");
  return error ? fail("server") : { ok: true };
}

/** Just the UPI ID, for the invoice builder (saving the whole form there would clear bank details). */
export async function saveUpi(upiId: string): Promise<Res> {
  const v = await getViewer();
  if (!v) return fail("server");
  const upi = clip(upiId, 100);
  if (!UPI_ID.test(upi)) return fail("bad_upi");
  const { error } = await v.supabase.from("workspaces").update({ upi_id: upi }).eq("id", v.workspaceId);
  return error ? fail("server") : { ok: true };
}

export async function uploadLogo(form: FormData): Promise<Res & { url?: string }> {
  const v = await getViewer();
  const file = form.get("logo");
  if (!v || !(file instanceof File)) return fail("server");
  if (!["image/png", "image/jpeg"].includes(file.type)) return fail("bad_logo");
  if (file.size > 500_000) return fail("logo_big");
  const admin = createAdminClient();
  await admin.storage.createBucket("logos", { public: true }).catch(() => {}); // already there after the first time
  const path = `${v.workspaceId}/logo.${file.type === "image/png" ? "png" : "jpg"}`;
  const { error } = await admin.storage.from("logos").upload(path, Buffer.from(await file.arrayBuffer()), { upsert: true, contentType: file.type });
  if (error) return fail("server");
  const url = `${admin.storage.from("logos").getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
  await v.supabase.from("workspaces").update({ logo_url: url }).eq("id", v.workspaceId);
  revalidatePath("/app", "layout");
  return { ok: true, url };
}

/* ───────── stages: rename, reorder, hide, add, restore ───────── */

async function stageCtx() {
  const v = await getViewer();
  if (!v) return null;
  return { v, stages: await loadStages(v.supabase, v.workspaceId) };
}

/** Positions are only an order, so renumber in steps of 10 after any change. */
async function renumber(v: NonNullable<Awaited<ReturnType<typeof getViewer>>>, ordered: StageRow[]) {
  await Promise.all(ordered.map((s, i) => (s.position === (i + 1) * 10 ? null : v.supabase.from("stages").update({ position: (i + 1) * 10 }).eq("id", s.id))));
}

const groupOf = (all: StageRow[], s: StageRow) => {
  const first = all.filter((x) => x.level === "deliverable").sort((a, b) => a.position - b.position)[0]?.position ?? Infinity;
  return s.level === "deliverable" ? "work" : s.position < first ? "pre" : "post";
};

export async function renameStage(id: string, name: string): Promise<Res> {
  const c = await stageCtx();
  if (!c) return fail("server");
  const label = clip(name, 40);
  const stage = c.stages.find((s) => s.id === id);
  if (!stage) return fail("not_found");
  if (!label && !stage.key) return fail("name_required"); // a custom stage needs a name
  const { error } = await c.v.supabase.from("stages").update({ custom_name: label || null }).eq("id", id);
  revalidatePath("/app", "layout");
  return error ? fail("server") : { ok: true };
}

/** Swaps with the neighbour inside the same group: before work, during work, or after approval. */
export async function moveStage(id: string, dir: -1 | 1): Promise<Res> {
  const c = await stageCtx();
  if (!c) return fail("server");
  const sorted = [...c.stages].sort((a, b) => a.position - b.position);
  const i = sorted.findIndex((s) => s.id === id);
  if (i < 0) return fail("not_found");
  const g = groupOf(sorted, sorted[i]);
  let j = i + dir;
  while (j >= 0 && j < sorted.length && groupOf(sorted, sorted[j]) !== g) j += dir;
  if (j < 0 || j >= sorted.length || groupOf(sorted, sorted[j]) !== g) return { ok: true };
  [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
  await renumber(c.v, sorted);
  revalidatePath("/app", "layout");
  return { ok: true };
}

export async function setStageHidden(id: string, hidden: boolean): Promise<Res> {
  const c = await stageCtx();
  const stage = c?.stages.find((s) => s.id === id);
  if (!c || !stage) return fail("not_found");
  if (hidden && stage.key && REQUIRED_KEYS.includes(stage.key)) return fail("stage_required");
  const { error } = await c.v.supabase.from("stages").update({ is_hidden: hidden }).eq("id", id);
  revalidatePath("/app", "layout");
  return error ? fail("server") : { ok: true };
}

export async function addStage(name: string, group: "pre" | "work" | "post"): Promise<Res> {
  const c = await stageCtx();
  const label = clip(name, 40);
  if (!c || !label) return fail("name_required");
  const sorted = [...c.stages].sort((a, b) => a.position - b.position);
  const last = [...sorted].reverse().find((s) => groupOf(sorted, s) === group);
  const at = last ? sorted.indexOf(last) + 1 : sorted.length;
  const { data, error } = await c.v.supabase.from("stages").insert({ workspace_id: c.v.workspaceId, custom_name: label, position: 99999, level: group === "work" ? "deliverable" : "deal" }).select("id, key, custom_name, position, level, gate_field, is_hidden").single();
  if (error || !data) return fail("server");
  sorted.splice(at, 0, data as StageRow);
  await renumber(c.v, sorted);
  revalidatePath("/app", "layout");
  return { ok: true };
}

export async function deleteStage(id: string): Promise<Res> {
  const c = await stageCtx();
  const stage = c?.stages.find((s) => s.id === id);
  if (!c || !stage) return fail("not_found");
  if (stage.key) return fail("stage_required");
  const [a, b] = await Promise.all([c.v.supabase.from("deals").select("id", { count: "exact", head: true }).eq("stage_id", id), c.v.supabase.from("deliverables").select("id", { count: "exact", head: true }).eq("stage_id", id)]);
  if ((a.count ?? 0) + (b.count ?? 0) > 0) return fail("stage_in_use");
  const { error } = await c.v.supabase.from("stages").delete().eq("id", id);
  revalidatePath("/app", "layout");
  return error ? fail("server") : { ok: true };
}

export async function restoreStages(): Promise<Res> {
  const c = await stageCtx();
  if (!c) return fail("server");
  const { v, stages } = c;
  const used = new Set<string>();
  const [d, dl] = await Promise.all([v.supabase.from("deals").select("stage_id"), v.supabase.from("deliverables").select("stage_id")]);
  for (const r of [...(d.data ?? []), ...(dl.data ?? [])]) if (r.stage_id) used.add(r.stage_id);
  await Promise.all(stages.filter((s) => !s.key && !used.has(s.id)).map((s) => v.supabase.from("stages").delete().eq("id", s.id)));
  await Promise.all(stages.filter((s) => s.key).map((s) => v.supabase.from("stages").update({ custom_name: null, is_hidden: false, position: (DEFAULT_ORDER.indexOf(s.key!) + 1) * 10 }).eq("id", s.id)));
  revalidatePath("/app", "layout");
  return { ok: true };
}

/* ───────── portfolio, reminders, push ───────── */

export async function savePortfolio(p: { is_public: boolean; slug: string; show_brand_names: boolean; show_rates: boolean; show_post_links: boolean }): Promise<Res> {
  const v = await getViewer();
  if (!v) return fail("server");
  const slug = clip(p.slug, 30).toLowerCase().replace(/^@/, "");
  if (p.is_public && !/^[a-z0-9][a-z0-9._-]{2,29}$/.test(slug)) return fail("bad_slug");
  if (slug && !/^[a-z0-9][a-z0-9._-]{2,29}$/.test(slug)) return fail("bad_slug");
  const { error } = await v.supabase.from("portfolio_settings").update({ is_public: !!p.is_public, slug: slug || null, show_brand_names: !!p.show_brand_names, show_rates: !!p.show_rates, show_post_links: !!p.show_post_links }).eq("workspace_id", v.workspaceId);
  if (error) return fail(error.code === "23505" ? "slug_taken" : "server");
  revalidatePath("/app", "layout");
  return { ok: true };
}

export async function setPref(name: string, on: boolean): Promise<Res> {
  const v = await getViewer();
  if (!v || !(PREFS as readonly string[]).includes(name)) return fail("server");
  const { error } = await createAdminClient().from("usage_counters").upsert({ workspace_id: v.workspaceId, key: `pref_${name}`, count: on ? 1 : 0 }, { onConflict: "workspace_id,key" });
  revalidatePath("/app", "layout");
  return error ? fail("server") : { ok: true };
}

export async function subscribePush(sub: { endpoint: string; keys: { p256dh: string; auth: string } }): Promise<Res> {
  const v = await getViewer();
  if (!v || !sub?.endpoint?.startsWith("https://") || !sub.keys?.p256dh || !sub.keys?.auth) return fail("server");
  // a shared phone can switch accounts, so the endpoint is re-pointed at whoever is signed in now
  const { error } = await createAdminClient().from("push_subscriptions").upsert({ endpoint: sub.endpoint, user_id: v.userId, keys: sub.keys }, { onConflict: "endpoint" });
  return error ? fail("server") : { ok: true };
}

export async function unsubscribePush(endpoint: string): Promise<Res> {
  const v = await getViewer();
  if (!v) return fail("server");
  await createAdminClient().from("push_subscriptions").delete().eq("endpoint", endpoint).eq("user_id", v.userId);
  return { ok: true };
}

export async function markNotificationsRead(): Promise<Res> {
  const v = await getViewer();
  if (!v) return fail("server");
  await v.supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  revalidatePath("/app", "layout");
  return { ok: true };
}

/* ───────── privacy ───────── */

export async function deleteAccount(confirm: string): Promise<Res> {
  const v = await getViewer();
  if (!v || confirm.trim().toUpperCase() !== "DELETE") return fail("confirm");
  const admin = createAdminClient();
  const { error: wsError } = await admin.from("workspaces").delete().eq("created_by", v.userId); // takes the deals, documents and payments with it
  if (wsError) return fail("server");
  await admin.from("phone_verifications").delete().eq("phone", v.profile.phone ?? "-");
  const { error } = await admin.auth.admin.deleteUser(v.userId);
  if (error) return fail("server");
  await (await createClient()).auth.signOut();
  redirect("/?deleted=1");
}
