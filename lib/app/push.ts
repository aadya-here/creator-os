import "server-only";
import * as webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";

let ready = false;
function init() {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  if (!ready) {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || "https://kolabo.in", pub, priv);
    ready = true;
  }
  return true;
}

export type Note = { kind: string; title: string; body?: string; url?: string; payload?: Record<string, unknown> };

/** Saves an in-app notification and, if the person has allowed it, pushes it to their phone. */
export async function notify(userId: string | null, note: Note, opts: { push?: boolean } = { push: true }) {
  if (!userId) return;
  const admin = createAdminClient();
  await admin.from("notifications").insert({ user_id: userId, kind: note.kind, payload: { title: note.title, body: note.body, url: note.url ?? "/app", ...note.payload }, channel: "in_app", sent_at: new Date().toISOString() });
  if (opts.push === false || !init()) return;
  const { data: subs } = await admin.from("push_subscriptions").select("endpoint, keys").eq("user_id", userId);
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify({ title: note.title, body: note.body, url: note.url ?? "/app" }), { TTL: 3600 });
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await admin.from("push_subscriptions").delete().eq("endpoint", s.endpoint); // the phone unsubscribed
      }
    }),
  );
}

export const PREFS = ["digest", "deadline", "overdue"] as const;
/** Reminder choices live in usage_counters (`pref_<name>`: 1 = on, 0 = off, missing = on). */
export async function prefOn(workspaceId: string, name: (typeof PREFS)[number]) {
  const { data } = await createAdminClient().from("usage_counters").select("count").eq("workspace_id", workspaceId).eq("key", `pref_${name}`).maybeSingle();
  return data ? data.count !== 0 : true;
}
