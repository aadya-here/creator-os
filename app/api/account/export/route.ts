import { getViewer } from "@/lib/app/session";

export const runtime = "nodejs";

/** Everything this account owns, as one JSON file. Read with the person's own session, so RLS decides what's included. */
export async function GET() {
  const v = await getViewer();
  if (!v) return new Response("Sign in first", { status: 401 });
  const tables = ["brands", "deals", "deliverables", "stage_events", "contracts", "invoices", "payments", "stages", "notifications"] as const;
  const out: Record<string, unknown> = { exported_at: new Date().toISOString(), profile: { display_name: v.profile.display_name, phone: v.profile.phone } };
  for (const t of tables) out[t] = (await v.supabase.from(t).select("*")).data ?? [];
  out.workspace = (await v.supabase.from("workspaces").select("*").eq("id", v.workspaceId).maybeSingle()).data;
  return new Response(JSON.stringify(out, null, 2), { headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="kolabo-export.json"', "cache-control": "private, no-store" } });
}
