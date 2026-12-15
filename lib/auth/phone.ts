import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Accepts "98765 43210", "+91 98765-43210", "919876543210" → "9876543210", or null. */
export function normalizeMobile(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const d = input.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

/** Supabase stores phones in E.164 without the plus. */
export const e164 = (mobile: string) => `91${mobile}`;

/**
 * Phone-only accounts need an email for Supabase's admin generateLink, which is how the server
 * starts a session after phone.email has verified the number. The .invalid TLD is reserved and never delivers.
 * Keep in sync with handle_new_user() in supabase/migrations.
 */
export const placeholderEmail = (mobile: string) => `${e164(mobile)}@phone.kolabo.invalid`;

/** Finds the account that owns this verified phone, or creates a phone-only one. Returns its email for generateLink. */
export async function findOrCreatePhoneUser(admin: SupabaseClient, mobile: string, name = ""): Promise<string> {
  const { data: profile } = await admin.from("profiles").select("user_id").eq("phone", mobile).maybeSingle();

  if (profile) {
    const { data, error } = await admin.auth.admin.getUserById(profile.user_id);
    if (error || !data.user?.email) throw new Error("phone owner has no email");
    return data.user.email;
  }

  const email = placeholderEmail(mobile);
  const { data, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    phone: e164(mobile),
    phone_confirm: true,
    user_metadata: { signup_method: "phone", ...(name ? { full_name: name } : {}) },
  });
  if (error || !data.user) throw new Error(`createUser failed: ${error?.message}`);

  // handle_new_user() has created the profile row; attach the verified phone.
  await admin.from("profiles").update({ phone: mobile, phone_verified_at: new Date().toISOString() }).eq("user_id", data.user.id);
  return email;
}

/** Only allow same-site relative redirects. */
export function safeNext(next: unknown, fallback = "/app") {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}

/** Makes sure a profile row exists (accounts created before the migration, or if the trigger ever missed one). */
export async function ensureProfile(admin: SupabaseClient, user: { id: string; email?: string | null; user_metadata?: Record<string, unknown> }) {
  const meta = user.user_metadata ?? {};
  const name = (meta.full_name ?? meta.name ?? null) as string | null;
  const email = user.email && !user.email.endsWith("@phone.kolabo.invalid") ? user.email : null;
  await admin.from("profiles").upsert({ user_id: user.id, display_name: name, email }, { onConflict: "user_id", ignoreDuplicates: true });
}

/** A phone-only account (made by phone sign-in) is identified by its placeholder email. */
export async function isPhoneOnlyAccount(admin: SupabaseClient, userId: string) {
  const { data } = await admin.auth.admin.getUserById(userId);
  return !!data.user?.email?.endsWith("@phone.kolabo.invalid");
}
