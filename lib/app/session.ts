import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { ensureProfile } from "@/lib/auth/phone";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { INVOICE_LIMIT, type Kind, type Plan } from "./plans";

type Profile = { display_name: string | null; phone: string | null; preferred_locale: "en" | "hi"; onboarded_at: string | null };
const KIND_ORDER: Kind[] = ["creator", "agency", "business"];

/**
 * The signed-in person, their profile and their workspace if they have one. A new account has none
 * until it picks a role in onboarding. Returns null if the database isn't set up, so the layout can say so.
 */
export const getAccount = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login?next=/app");

  await ensureProfile(createAdminClient(), data.user);
  const [profile, members] = await Promise.all([
    supabase.from("profiles").select("display_name, phone, preferred_locale, onboarded_at").eq("user_id", data.user.id).single(),
    supabase.from("workspace_members").select("workspace_id, workspaces!inner(kind)").eq("user_id", data.user.id),
  ]);
  if (profile.error || members.error) {
    console.error("[app] setup incomplete:", profile.error?.message ?? members.error?.message);
    return null;
  }

  // One workspace per person in v1; if someone has two kinds, the creator one wins.
  const rows = (members.data ?? []) as unknown as { workspace_id: string; workspaces: { kind: Kind } }[];
  const mine = rows.sort((a, b) => KIND_ORDER.indexOf(a.workspaces.kind) - KIND_ORDER.indexOf(b.workspaces.kind))[0];
  let plan: Plan | null = null;
  if (mine) {
    const { data: s, error } = await supabase.rpc("workspace_status", { p_ws: mine.workspace_id });
    if (error) {
      console.error("[app] workspace status:", error.message);
      return null;
    }
    plan = {
      kind: s.kind,
      paid: !!s.paid,
      trialEndsAt: s.trial_ends_at ?? null,
      invoicesUsed: s.invoices_used ?? null,
      invoiceLimit: s.invoice_limit ?? INVOICE_LIMIT,
    };
  }
  return {
    supabase,
    userId: data.user.id,
    profile: profile.data as Profile,
    workspaceId: mine?.workspace_id ?? null,
    plan,
  };
});

/**
 * The signed-in person with their workspace. Every page and action under /app calls this; queries made
 * with `supabase` are still limited by RLS. Someone without a workspace is sent to pick a role.
 */
export const getViewer = cache(async () => {
  const account = await getAccount();
  if (!account) return null;
  if (!account.workspaceId || !account.plan) redirect("/app/onboarding");
  return { ...account, workspaceId: account.workspaceId, plan: account.plan };
});

export type Viewer = NonNullable<Awaited<ReturnType<typeof getViewer>>>;
