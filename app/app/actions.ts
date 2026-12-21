"use server";

import { redirect } from "next/navigation";
import { rupeesToPaise } from "@/lib/app/money";
import { KINDS, type Kind } from "@/lib/app/plans";
import { getAccount, getViewer } from "@/lib/app/session";

// Server actions can be called directly by anyone, so each one checks the session and validates its input.

/** Onboarding step 0: creates the person's workspace for the role they picked. */
export async function chooseRole(kind: string): Promise<{ ok: boolean }> {
  const a = await getAccount();
  if (!a || !KINDS.includes(kind as Kind)) return { ok: false };
  if (a.workspaceId) return { ok: true }; // already has one; onboarding carries on with it
  const { error } = await a.supabase.rpc("create_workspace", { p_kind: kind });
  if (error) console.error("[onboarding] create_workspace:", error.message);
  return { ok: !error };
}

const BUDGETS = ["under_1l", "1l_5l", "5l_20l", "over_20l"];

/** Business sign-up: saves who to call, finishes onboarding and lands on the "we'll call you" home. */
export async function saveBusinessLead(input: { company: string; website: string; budget: string; phone: string; locale: string }): Promise<{ ok: boolean; error?: string }> {
  const v = await getViewer();
  if (!v || v.plan.kind !== "business") return { ok: false, error: "server" };
  const company = String(input?.company ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
  if (!company) return { ok: false, error: "company" };
  const website = String(input?.website ?? "").trim().slice(0, 200) || null;
  const budget = BUDGETS.includes(input?.budget) ? input.budget : null;
  const digits = String(input?.phone ?? "").replace(/\D/g, "").slice(-10);
  if (digits.length !== 10 || !/^[6-9]/.test(digits)) return { ok: false, error: "invalid_phone" };
  const row = { workspace_id: v.workspaceId, company, website, budget_band: budget, phone: `+91${digits}` };
  const { error } = await v.supabase.from("business_leads").upsert(row, { onConflict: "workspace_id" });
  if (error) return { ok: false, error: "server" };
  await v.supabase.from("workspaces").update({ name: company }).eq("id", v.workspaceId);
  await v.supabase.from("profiles").update({ preferred_locale: input?.locale === "hi" ? "hi" : "en", onboarded_at: new Date().toISOString() }).eq("user_id", v.userId);
  redirect("/app");
}

export async function saveLocale(locale: string) {
  const v = await getViewer();
  if (!v || (locale !== "en" && locale !== "hi")) return;
  await v.supabase.from("profiles").update({ preferred_locale: locale }).eq("user_id", v.userId);
}

export async function finishOnboarding(locale: string, addDeal: boolean) {
  const v = await getViewer();
  if (!v) return;
  const { error } = await v.supabase
    .from("profiles")
    .update({ preferred_locale: locale === "hi" ? "hi" : "en", onboarded_at: new Date().toISOString() })
    .eq("user_id", v.userId);
  if (error) throw new Error("could not finish onboarding");
  redirect(addDeal ? "/app/deals/new" : "/app");
}

export type CreateDealResult = { error: "brand" | "amount" | "server" };

export async function createDeal(input: { brand: string; amount: string; notes: string }): Promise<CreateDealResult> {
  const v = await getViewer();
  if (!v) return { error: "server" };

  const brand = String(input?.brand ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
  if (!brand) return { error: "brand" };
  const paise = rupeesToPaise(input?.amount);
  if (paise === null) return { error: "amount" };
  const notes = String(input?.notes ?? "").trim().slice(0, 2000) || null;

  const { supabase, workspaceId } = v;
  const findBrand = () =>
    supabase
      .from("brands")
      .select("id")
      .eq("workspace_id", workspaceId)
      .ilike("name", brand.replace(/[\\%_]/g, "\\$&")) // exact match, ignoring case
      .limit(1)
      .maybeSingle();

  let brandId = (await findBrand()).data?.id as string | undefined;
  if (!brandId) {
    const created = await supabase.from("brands").insert({ workspace_id: workspaceId, name: brand }).select("id").single();
    brandId = created.data?.id ?? (await findBrand()).data?.id; // another tab may have added it just now
  }
  if (!brandId) return { error: "server" };

  const { data: deal, error } = await supabase
    .from("deals")
    .insert({ owner_workspace_id: workspaceId, brand_id: brandId, value_paise: paise, notes })
    .select("id, stage_id")
    .single();
  if (error || !deal) {
    console.error("[deal] create failed:", error?.message);
    return { error: "server" };
  }
  await supabase.from("stage_events").insert({ deal_id: deal.id, to_stage_id: deal.stage_id });

  redirect(`/app?added=${deal.id}`);
}
