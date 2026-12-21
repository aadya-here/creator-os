import crypto from "node:crypto";
import { e164, ensureProfile, findOrCreatePhoneUser, isPhoneOnlyAccount, normalizeMobile, safeNext } from "@/lib/auth/phone";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { removeEmptyWorkspaces } from "@/lib/auth/workspaces";

/**
 * phone.email "Sign in with Phone": their widget verifies the number by SMS, then hands the browser a
 * user_json_url. We fetch that JSON ourselves (never trust numbers sent by the browser), and only
 * from phone.email's own host, so a forged URL can't sign anyone in.
 */
const USER_JSON_URL = /^https:\/\/user\.phone\.email\/user_[A-Za-z0-9_-]+\.json$/;

type PhoneEmailUser = {
  user_country_code?: string;
  user_phone_number?: string;
  user_first_name?: string;
  user_last_name?: string;
};

const fail = (error: string, status: number) => Response.json({ ok: false, error }, { status });

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const url = typeof body.user_json_url === "string" ? body.user_json_url : "";
  const purpose = body.purpose === "link" ? "link" : "signin";
  if (!USER_JSON_URL.test(url)) return fail("invalid", 400);

  const supabase = await createClient();
  const admin = createAdminClient();

  // The number the person typed. phone.email can skip the SMS when it remembers a recent
  // verification in this browser, so make sure what it vouches for is what they asked to verify.
  const expected = body.expected_phone ? normalizeMobile(body.expected_phone) : null;

  let userId: string | null = null;
  if (purpose === "link") {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return fail("not_signed_in", 401);
    userId = data.user.id;
    await ensureProfile(admin, data.user);
  }

  let info: PhoneEmailUser;
  try {
    const res = await fetch(url, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!res.ok) return fail("invalid", 400);
    info = (await res.json()) as PhoneEmailUser;
  } catch {
    return fail("fetch_failed", 502);
  }

  const country = String(info.user_country_code ?? "").replace(/\D/g, "");
  if (country !== "91") return fail("india_only", 400);
  const mobile = normalizeMobile(String(info.user_phone_number ?? ""));
  if (!mobile) return fail("invalid", 400);
  if (expected && expected !== mobile) return fail("different_number", 400);

  // Each verification may be used once: the docs don't say the URL expires, so a leaked one must not be replayable.
  const urlHash = crypto.createHash("sha256").update(url).digest("hex");
  const { error: replayError } = await admin.from("phone_verifications").insert({ url_hash: urlHash, phone: mobile, purpose });
  if (replayError) return fail(replayError.code === "23505" ? "used" : "server_error", replayError.code === "23505" ? 400 : 500);

  if (purpose === "link") {
    const { data: owner } = await admin.from("profiles").select("user_id").eq("phone", mobile).maybeSingle();
    if (owner && owner.user_id !== userId) {
      // Already on another account. If that account is an empty phone-only one (made by signing in
      // with this same number), the person has just proved they own it: fold it into this account.
      // Never delete an account that has deals.
      if (!(await isPhoneOnlyAccount(admin, owner.user_id))) return fail("phone_taken", 409);
      if (!(await removeEmptyWorkspaces(admin, owner.user_id))) return fail("phone_taken", 409);
      const { error: delError } = await admin.auth.admin.deleteUser(owner.user_id);
      if (delError) return fail("server_error", 500);
    }

    const { data: updated, error } = await admin
      .from("profiles")
      .update({ phone: mobile, phone_verified_at: new Date().toISOString() })
      .eq("user_id", userId!)
      .select("user_id");
    if (error) return fail(error.code === "23505" ? "phone_taken" : "server_error", error.code === "23505" ? 409 : 500);
    if (!updated?.length) return fail("server_error", 500); // never report success if nothing was saved

    const { error: authError } = await admin.auth.admin.updateUserById(userId!, { phone: e164(mobile), phone_confirm: true });
    if (authError) console.error("[phone] auth phone update failed", authError.message);
    return Response.json({ ok: true });
  }

  // Sign-in: start a Supabase session for whoever owns this verified number (creating a phone-only account if new).
  try {
    const name = [info.user_first_name, info.user_last_name].filter(Boolean).join(" ").trim();
    const email = await findOrCreatePhoneUser(admin, mobile, name);
    const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    if (linkError || !link.properties?.hashed_token) throw new Error(linkError?.message ?? "no token");
    const { error } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: link.properties.hashed_token });
    if (error) throw error;
  } catch (e) {
    console.error("[phone] session failed", e instanceof Error ? e.message : e);
    return fail("server_error", 500);
  }
  return Response.json({ ok: true, next: safeNext(body.next) });
}
