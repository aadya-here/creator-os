"use server";

import { revalidatePath } from "next/cache";
import { dealFor, invoiceDoc, isToken, loadStages, logEvent, resolveGate } from "@/lib/app/data";
import { addDays, todayIST, toIso } from "@/lib/app/dates";
import { average, fasterBy, payDays } from "@/lib/app/pay-speed";
import { UPI_ID, totals, type LineItem } from "@/lib/app/invoice";
import { rupeesToPaise } from "@/lib/app/money";
import { notify } from "@/lib/app/push";
import { paywallEnforced } from "@/lib/app/plans";
import { getViewer } from "@/lib/app/session";
import type { Clauses } from "@/lib/app/contract";
import { createAdminClient } from "@/lib/supabase/admin";

type Res<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

/* ───────── contracts ───────── */

export async function saveContractDraft(dealId: string, clauses: Clauses): Promise<Res<{ id: string }>> {
  const v = await getViewer();
  const deal = v && (await dealFor(v, dealId));
  if (!v || !deal) return fail("not_found");
  const { data: existing } = await v.supabase.from("contracts").select("id").eq("deal_id", dealId).eq("status", "draft").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (existing) {
    const { error } = await v.supabase.from("contracts").update({ clauses }).eq("id", existing.id);
    return error ? fail("server") : { ok: true, id: existing.id };
  }
  const { data, error } = await v.supabase.from("contracts").insert({ deal_id: dealId, clauses }).select("id").single();
  return error || !data ? fail("server") : { ok: true, id: data.id };
}

/** Marks the draft as sent. The share link was created with the draft; nothing is sent from here. */
export async function sendContract(contractId: string): Promise<Res<{ token: string }>> {
  const v = await getViewer();
  if (!v) return fail("server");
  const { data: c } = await v.supabase.from("contracts").select("id, deal_id, status, share_token").eq("id", contractId).maybeSingle();
  if (!c) return fail("not_found");
  if (c.status === "draft") {
    const { error } = await createAdminClient().from("contracts").update({ status: "sent", sent_at: new Date().toISOString() }).eq("id", c.id).eq("status", "draft");
    if (error) return fail("server");
    const deal = await dealFor(v, c.deal_id);
    if (deal) await resolveGate(v.supabase, await loadStages(v.supabase, deal.owner_workspace_id), deal.id, "contract");
  }
  revalidatePath(`/app/deals/${c.deal_id}`);
  return { ok: true, token: c.share_token };
}

/* ───────── invoices ───────── */

export type InvoiceInput = { id?: string; date: string; dueDate: string; lines: LineItem[]; gstOn: boolean; tdsPct: number };

export async function saveInvoiceDraft(dealId: string, input: InvoiceInput): Promise<Res<{ id: string }>> {
  const v = await getViewer();
  const deal = v && (await dealFor(v, dealId));
  if (!v || !deal) return fail("not_found");
  const lines = (input.lines ?? [])
    .map((l) => ({ description: String(l.description ?? "").trim().slice(0, 200), amount_paise: Math.round(Number(l.amount_paise)) }))
    .filter((l) => l.description && Number.isFinite(l.amount_paise) && l.amount_paise > 0)
    .slice(0, 30);
  const t = totals(lines, !!input.gstOn, [0, 1, 2, 10].includes(input.tdsPct) ? input.tdsPct : 0);
  const row = { date: /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? input.date : todayIST(), due_date: /^\d{4}-\d{2}-\d{2}$/.test(input.dueDate) ? input.dueDate : null, line_items: lines, subtotal_paise: t.subtotal, gst_paise: t.gst, tds_paise: t.tds, total_paise: t.total };

  if (input.id) {
    const { data, error } = await v.supabase.from("invoices").update(row).eq("id", input.id).eq("deal_id", dealId).select("id").maybeSingle();
    return error || !data ? fail("server") : { ok: true, id: data.id };
  }
  const { data, error } = await v.supabase.from("invoices").insert({ ...row, deal_id: dealId, issuer_workspace_id: deal.owner_workspace_id }).select("id").single();
  return error || !data ? fail("server") : { ok: true, id: data.id };
}

export async function deleteDraftInvoice(id: string): Promise<Res> {
  const v = await getViewer();
  if (!v) return fail("server");
  const { data } = await v.supabase.from("invoices").delete().eq("id", id).select("deal_id").maybeSingle();
  if (data) revalidatePath(`/app/deals/${data.deal_id}`);
  return data ? { ok: true } : fail("not_found");
}

/** Sends the invoice: gives it its number and moves the deal to "Invoice raised". */
export async function issueInvoice(invoiceId: string): Promise<Res<{ token: string; number: string }>> {
  const v = await getViewer();
  if (!v) return fail("server");
  const { data: inv } = await v.supabase.from("invoices").select("id, deal_id, issuer_workspace_id, status, subtotal_paise, share_token").eq("id", invoiceId).maybeSingle();
  if (!inv) return fail("not_found");
  if (inv.status !== "draft") return fail("already_sent");
  if (!v.profile.phone) return fail("phone_required"); // PRD §6.1: verified phone before the first invoice
  if (Number(inv.subtotal_paise) <= 0) return fail("empty_invoice");
  const { data: ws } = await v.supabase.from("workspaces").select("upi_id, legal_name").eq("id", inv.issuer_workspace_id).single();
  if (!ws?.upi_id || !UPI_ID.test(ws.upi_id)) return fail("upi_required");
  if (!ws.legal_name && !v.profile.display_name) return fail("name_required");

  // Numbering, the free-invoice limit and "sent" happen in one database transaction (issue_invoice).
  const { data: issued, error: issueError } = await createAdminClient().rpc("issue_invoice", { p_invoice: invoiceId, p_enforce: paywallEnforced() });
  if (issueError) {
    const known = ["trial_exhausted", "trial_ended", "already_sent", "not_found"].find((k) => issueError.message.includes(k));
    if (!known) console.error("[invoice] issue:", issueError.message);
    return fail(known ?? "server");
  }
  const number = (issued as { number: string }).number;

  const deal = await dealFor(v, inv.deal_id);
  if (deal) {
    const stages = await loadStages(v.supabase, deal.owner_workspace_id);
    const raised = stages.find((s) => s.key === "invoice_raised");
    const cur = stages.find((s) => s.id === deal.stage_id);
    if (raised && cur && cur.position < raised.position && deal.status === "active") {
      await v.supabase.from("deals").update({ stage_id: raised.id }).eq("id", deal.id);
      await logEvent(v.supabase, { deal_id: deal.id, from_stage_id: cur.id, to_stage_id: raised.id });
    }
  }
  revalidatePath(`/app/deals/${inv.deal_id}`);
  revalidatePath("/app");
  return { ok: true, token: inv.share_token, number };
}

export async function voidInvoice(invoiceId: string): Promise<Res> {
  const v = await getViewer();
  if (!v) return fail("server");
  const { data: inv } = await v.supabase.from("invoices").select("id, deal_id, status").eq("id", invoiceId).maybeSingle();
  if (!inv || inv.status === "draft" || inv.status === "paid" || inv.status === "void") return fail("not_found");
  const { error } = await createAdminClient().from("invoices").update({ status: "void" }).eq("id", invoiceId); // the number stays used
  revalidatePath(`/app/deals/${inv.deal_id}`);
  return error ? fail("server") : { ok: true };
}

/* ───────── payments ───────── */

/** Records money received. Paid in full: the deal moves to "Payment received" and is archived (undo for 7 days). */
export async function recordPayment(invoiceId: string, input: { amount: string; date: string; method: string; note?: string }): Promise<Res<{ paid: boolean; fasterBy: number | null }>> {
  const v = await getViewer();
  if (!v) return fail("server");
  const doc = await invoiceDoc(v.supabase, { id: invoiceId });
  if (!doc || !["sent", "viewed"].includes(doc.inv.status)) return fail("not_found");
  const paise = rupeesToPaise(input.amount);
  if (paise === null) return fail("amount");
  const date = /^\d{4}-\d{2}-\d{2}$/.test(input.date) && input.date <= addDays(todayIST(), 1) ? input.date : todayIST();
  const method = ["upi", "bank", "other"].includes(input.method) ? input.method : "upi";

  const admin = createAdminClient();
  const { error } = await admin.from("payments").insert({ invoice_id: invoiceId, amount_paise: paise, received_on: date, method, note: input.note?.trim().slice(0, 300) || null });
  if (error) return fail("server");

  const { data: all } = await admin.from("payments").select("amount_paise, received_on").eq("invoice_id", invoiceId);
  const received = (all ?? []).reduce((n, p) => n + Number(p.amount_paise), 0);
  const due = Number(doc.inv.total_paise) - Number(doc.inv.tds_paise);
  const paid = received >= due;
  let sooner: number | null = null;
  if (paid) {
    sooner = await soonerThanUsual(v.supabase, doc.deal?.brand_id, invoiceId, doc.inv.sent_at, (all ?? []).map((p) => p.received_on as string).sort().pop() ?? date).catch(() => null);
    await admin.from("invoices").update({ status: "paid" }).eq("id", invoiceId);
    const deal = await dealFor(v, doc.inv.deal_id);
    if (deal) {
      const stages = await loadStages(v.supabase, deal.owner_workspace_id);
      const done = stages.find((s) => s.key === "payment_received");
      if (done) {
        await v.supabase.from("deals").update({ stage_id: done.id, status: "archived", archived_at: new Date().toISOString() }).eq("id", deal.id);
        await logEvent(v.supabase, { deal_id: deal.id, from_stage_id: deal.stage_id, to_stage_id: done.id });
      }
    }
  }
  revalidatePath("/app", "layout");
  return { ok: true, paid, fasterBy: sooner };
}

/** "Paisa mila, 3 days faster than usual": compares this invoice with the brand's other paid invoices. */
async function soonerThanUsual(db: NonNullable<Awaited<ReturnType<typeof getViewer>>>["supabase"], brandId: string | undefined, invoiceId: string, sentAt: string | null, paidOn: string) {
  if (!brandId || !sentAt) return null;
  const { data: deals } = await db.from("deals").select("id").eq("brand_id", brandId);
  const ids = (deals ?? []).map((d) => d.id);
  if (!ids.length) return null;
  const { data: invs } = await db.from("invoices").select("id, status, sent_at").in("deal_id", ids).eq("status", "paid").neq("id", invoiceId);
  if (!invs?.length) return null;
  const { data: pays } = await db.from("payments").select("invoice_id, received_on").in("invoice_id", invs.map((i) => i.id));
  const usual = average(payDays(invs.map((i) => ({ id: i.id, status: i.status, sent_on: i.sent_at ? toIso(i.sent_at) : null })), pays ?? []).map((x) => x.days));
  const [mine] = payDays([{ id: invoiceId, status: "paid", sent_on: toIso(sentAt) }], [{ invoice_id: invoiceId, received_on: paidOn }]);
  return mine ? fasterBy(mine.days, usual) : null;
}

/** Undo "paid" within 7 days: reopens the deal and removes the payment(s) recorded at that moment. */
export async function undoPaid(dealId: string): Promise<Res> {
  const v = await getViewer();
  const deal = v && (await dealFor(v, dealId));
  if (!v || !deal || deal.status !== "archived" || !deal.archived_at) return fail("not_found");
  if (Date.now() - Date.parse(deal.archived_at) > 7 * 86_400_000) return fail("undo_expired");

  const admin = createAdminClient();
  const { data: invs } = await admin.from("invoices").select("id").eq("deal_id", dealId).eq("status", "paid");
  const ids = (invs ?? []).map((i) => i.id);
  if (ids.length) {
    const from = new Date(Date.parse(deal.archived_at) - 15_000).toISOString();
    await admin.from("payments").delete().in("invoice_id", ids).gte("created_at", from);
    await admin.from("invoices").update({ status: "sent" }).in("id", ids);
  }
  const stages = await loadStages(v.supabase, deal.owner_workspace_id);
  const raised = stages.find((s) => s.key === "invoice_raised");
  await v.supabase.from("deals").update({ status: "active", archived_at: null, ...(raised ? { stage_id: raised.id } : {}) }).eq("id", dealId);
  await logEvent(v.supabase, { deal_id: dealId, from_stage_id: deal.stage_id, to_stage_id: raised?.id ?? null });
  revalidatePath("/app", "layout");
  return { ok: true };
}

/* ───────── brand-side "viewed" (public: no sign-in) ───────── */

/** Called by the share page's own script, so link previews (which don't run scripts) don't count as a view. */
export async function markViewed(kind: "invoice" | "contract", token: string) {
  if (!isToken(token)) return;
  const admin = createAdminClient();
  const now = new Date().toISOString();
  if (kind === "invoice") {
    const { data: inv } = await admin.from("invoices").select("id, deal_id, number, status, viewed_at, issuer_workspace_id").eq("share_token", token).maybeSingle();
    if (!inv || inv.viewed_at || inv.status === "draft") return;
    await admin.from("invoices").update({ viewed_at: now, ...(inv.status === "sent" ? { status: "viewed" } : {}) }).eq("id", inv.id);
    await tell(admin, inv.deal_id, inv.issuer_workspace_id, "invoice_viewed", (b) => `${b} opened invoice ${inv.number}`);
  } else {
    const { data: c } = await admin.from("contracts").select("id, deal_id, status, viewed_at").eq("share_token", token).maybeSingle();
    if (!c || c.viewed_at || c.status === "draft") return;
    await admin.from("contracts").update({ viewed_at: now, ...(c.status === "sent" ? { status: "viewed" } : {}) }).eq("id", c.id);
    const { data: d } = await admin.from("deals").select("owner_workspace_id").eq("id", c.deal_id).single();
    if (d) await tell(admin, c.deal_id, d.owner_workspace_id, "contract_viewed", (b) => `${b} opened your contract`);
  }
}

async function tell(admin: ReturnType<typeof createAdminClient>, dealId: string, workspaceId: string, kind: string, title: (brand: string) => string) {
  const [{ data: deal }, { data: ws }] = await Promise.all([admin.from("deals").select("brand_id").eq("id", dealId).single(), admin.from("workspaces").select("created_by").eq("id", workspaceId).single()]);
  const { data: brand } = deal ? await admin.from("brands").select("name").eq("id", deal.brand_id).single() : { data: null };
  await notify(ws?.created_by ?? null, { kind, title: title(brand?.name ?? "Your brand"), url: `/app/deals/${dealId}` });
}

/** Unpaid, sent invoices for a deal with what is still owed, for the "Mark paid" sheet. */
export async function payableInvoices(dealId: string): Promise<{ ok: true; invoices: { id: string; number: string; remainingPaise: number }[] } | { ok: false; error: string }> {
  const v = await getViewer();
  const deal = v && (await dealFor(v, dealId));
  if (!v || !deal) return fail("not_found");
  const { data: invs } = await v.supabase.from("invoices").select("id, number, total_paise, tds_paise").eq("deal_id", dealId).in("status", ["sent", "viewed"]).order("created_at");
  const ids = (invs ?? []).map((i) => i.id);
  const { data: pays } = ids.length ? await v.supabase.from("payments").select("invoice_id, amount_paise").in("invoice_id", ids) : { data: [] };
  return {
    ok: true,
    invoices: (invs ?? []).map((i) => ({
      id: i.id,
      number: i.number ?? "",
      remainingPaise: Number(i.total_paise) - Number(i.tds_paise) - (pays ?? []).filter((p) => p.invoice_id === i.id).reduce((n, p) => n + Number(p.amount_paise), 0),
    })),
  };
}
