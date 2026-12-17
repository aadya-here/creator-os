import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { ensureProfile } from "@/lib/auth/phone";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * The signed-in creator, with their profile and workspace (created on first visit).
 * Every page and action calls this; queries made with `supabase` are still limited by RLS.
 * Returns null if the database isn't set up, so the layout can say so instead of crashing.
 */
export const getViewer = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login?next=/app");

  await ensureProfile(createAdminClient(), data.user);
  const [workspace, profile] = await Promise.all([
    supabase.rpc("ensure_creator_workspace"),
    supabase.from("profiles").select("display_name, phone, preferred_locale, onboarded_at").eq("user_id", data.user.id).single(),
  ]);
  if (workspace.error || profile.error) {
    console.error("[app] setup incomplete:", workspace.error?.message ?? profile.error?.message);
    return null;
  }
  return {
    supabase,
    userId: data.user.id,
    workspaceId: workspace.data as string,
    profile: profile.data as { display_name: string | null; phone: string | null; preferred_locale: "en" | "hi"; onboarded_at: string | null },
  };
});
