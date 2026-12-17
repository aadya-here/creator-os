import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Deletes a user's creator workspace, but only if it holds no deals. Returns false if it must be kept. */
export async function removeEmptyWorkspaces(admin: SupabaseClient, userId: string): Promise<boolean> {
  const { data: spaces, error } = await admin.from("workspaces").select("id").eq("created_by", userId);
  if (error) return false;
  if (!spaces.length) return true;
  const ids = spaces.map((w) => w.id as string);
  const { count, error: countError } = await admin.from("deals").select("id", { count: "exact", head: true }).in("owner_workspace_id", ids);
  if (countError || count !== 0) return false;
  return !(await admin.from("workspaces").delete().in("id", ids)).error;
}
