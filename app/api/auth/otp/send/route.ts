import { clientIp, normalizeMobile } from "@/lib/auth/phone";
import { otpProvider } from "@/lib/otp";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const RESEND_SECONDS = 30;
const MAX_PER_PHONE_PER_HOUR = 5;
const MAX_PER_IP_PER_HOUR = 20; // SMS costs money: cap abuse ("SMS pumping")

const fail = (error: string, status: number, extra: object = {}) => Response.json({ ok: false, error, ...extra }, { status });

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const mobile = normalizeMobile(body.phone);
  const purpose = body.purpose === "link" ? "link" : "signin";
  if (!mobile) return fail("invalid_phone", 400);

  let userId: string | null = null;
  if (purpose === "link") {
    const { data } = await (await createClient()).auth.getUser();
    if (!data.user) return fail("not_signed_in", 401);
    userId = data.user.id;
  }

  const admin = createAdminClient();
  const ip = clientIp(req);
  const hourAgo = new Date(Date.now() - 3600_000).toISOString();

  const { data: recent } = await admin
    .from("otp_requests")
    .select("created_at")
    .eq("phone", mobile)
    .gte("created_at", hourAgo)
    .order("created_at", { ascending: false });
  if (recent?.[0]) {
    const wait = RESEND_SECONDS - Math.floor((Date.now() - Date.parse(recent[0].created_at)) / 1000);
    if (wait > 0) return fail("too_soon", 429, { retryIn: wait });
  }
  if ((recent?.length ?? 0) >= MAX_PER_PHONE_PER_HOUR) return fail("too_many", 429);

  const { count: ipCount } = await admin.from("otp_requests").select("id", { count: "exact", head: true }).eq("ip", ip).gte("created_at", hourAgo);
  if ((ipCount ?? 0) >= MAX_PER_IP_PER_HOUR) return fail("too_many", 429);

  if (purpose === "link") {
    const { data: owner } = await admin.from("profiles").select("user_id").eq("phone", mobile).maybeSingle();
    if (owner && owner.user_id !== userId) return fail("phone_taken", 409);
  }

  const provider = otpProvider();
  let sent;
  try {
    sent = await provider.send(mobile);
  } catch (e) {
    console.error("[otp] send failed", e instanceof Error ? e.message : e);
    return fail("send_failed", 502);
  }

  await admin.from("otp_requests").insert({ phone: mobile, purpose, user_id: userId, ip, provider: provider.name, provider_ref: sent.ref });

  // devOtp is only ever set outside production (Eko UAT echoes it; the dev provider makes it up).
  return Response.json({ ok: true, resendIn: RESEND_SECONDS, ...(sent.devOtp ? { devOtp: sent.devOtp } : {}) });
}
