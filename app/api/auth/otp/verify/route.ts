import { e164, findOrCreatePhoneUser, normalizeMobile, safeNext } from "@/lib/auth/phone";
import { OTP_LENGTH, otpProvider } from "@/lib/otp";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const CODE_TTL_MS = 10 * 60_000;
const MAX_ATTEMPTS = 5;

const fail = (error: string, status: number) => Response.json({ ok: false, error }, { status });

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const mobile = normalizeMobile(body.phone);
  const otp = typeof body.otp === "string" ? body.otp.trim() : "";
  const purpose = body.purpose === "link" ? "link" : "signin";
  if (!mobile) return fail("invalid_phone", 400);
  if (!new RegExp(`^\\d{${OTP_LENGTH}}$`).test(otp)) return fail("wrong", 400);

  const supabase = await createClient();
  const admin = createAdminClient();

  let userId: string | null = null;
  if (purpose === "link") {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return fail("not_signed_in", 401);
    userId = data.user.id;
  }

  // The latest unused code for this phone and purpose.
  let q = admin
    .from("otp_requests")
    .select("id, provider_ref, attempts")
    .eq("phone", mobile)
    .eq("purpose", purpose)
    .is("consumed_at", null)
    .gte("created_at", new Date(Date.now() - CODE_TTL_MS).toISOString())
    .order("created_at", { ascending: false })
    .limit(1);
  if (userId) q = q.eq("user_id", userId);
  const { data: request } = await q.maybeSingle();

  if (!request) return fail("expired", 400);
  if (request.attempts >= MAX_ATTEMPTS) return fail("too_many_attempts", 429);
  await admin.from("otp_requests").update({ attempts: request.attempts + 1 }).eq("id", request.id);

  const result = await otpProvider().verify(mobile, otp, request.provider_ref);
  if (!result.ok) return fail(result.reason, result.reason === "provider_error" ? 502 : 400);

  await admin.from("otp_requests").update({ consumed_at: new Date().toISOString() }).eq("id", request.id);

  if (purpose === "link") {
    const { error: profileError } = await admin
      .from("profiles")
      .update({ phone: mobile, phone_verified_at: new Date().toISOString() })
      .eq("user_id", userId!);
    if (profileError) return fail(profileError.code === "23505" ? "phone_taken" : "server_error", profileError.code === "23505" ? 409 : 500);
    await admin.auth.admin.updateUserById(userId!, { phone: e164(mobile), phone_confirm: true });
    return Response.json({ ok: true });
  }

  // Sign-in: the phone is verified by the OTP provider, so start a Supabase session for its owner.
  try {
    const email = await findOrCreatePhoneUser(admin, mobile);
    const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    if (linkError || !link.properties?.hashed_token) throw new Error(linkError?.message ?? "no token");
    const { error } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: link.properties.hashed_token });
    if (error) throw error;
  } catch (e) {
    console.error("[otp] session failed", e instanceof Error ? e.message : e);
    return fail("server_error", 500);
  }
  return Response.json({ ok: true, next: safeNext(body.next) });
}
