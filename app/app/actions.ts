"use server";

import { redirect } from "next/navigation";
import { rupeesToPaise } from "@/lib/app/money";
import { getViewer } from "@/lib/app/session";

// Server actions can be called directly by anyone, so each one checks the session and validates its input.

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
