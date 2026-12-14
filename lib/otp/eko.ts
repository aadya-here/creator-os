import "server-only";
import crypto from "node:crypto";
import { env } from "../env";
import type { OtpProvider } from "./types";

// Eko Platform Services mobile OTP: https://eps.eko.in/docs/mobile-otp-send
// UAT base: https://staging.eko.in/ekoapi/v3 · Production: https://api.eko.in/ekoicici/v3

type EkoEnvelope<T> = { status: number; response_status_id?: number; message?: string; data?: T; invalid_params?: Record<string, string> };

/** secret-key = base64(HMAC-SHA256(key = base64(access_key) as a string, message = ms timestamp)). Fresh per request. */
function authHeaders() {
  const ts = String(Date.now());
  const key = Buffer.from(env("EKO_ACCESS_KEY")).toString("base64");
  return {
    developer_key: env("EKO_DEVELOPER_KEY"),
    "secret-key": crypto.createHmac("sha256", key).update(ts).digest("base64"),
    "secret-key-timestamp": ts,
    "content-type": "application/json",
  };
}

async function call<T>(method: "POST" | "PUT", path: string, body: Record<string, string>): Promise<EkoEnvelope<T>> {
  const res = await fetch(env("EKO_BASE_URL") + path, {
    method,
    headers: authHeaders(),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  // Auth failures come back as HTTP 401 with the same envelope; business errors as 200 with status != 0.
  return (await res.json()) as EkoEnvelope<T>;
}

export const ekoProvider: OtpProvider = {
  name: "eko",

  async send(mobile) {
    const r = await call<{ otp_ref_id: string; otp?: string }>("POST", "/tools/kyc/mobile/otp", {
      initiator_id: env("EKO_INITIATOR_ID"),
      csp_id: env("EKO_CSP_ID"),
      mobile,
    });
    if (r.status !== 0 || !r.data?.otp_ref_id) {
      throw new Error(`Eko send failed: status ${r.status} ${r.message ?? ""}`);
    }
    // UAT echoes the OTP back; never pass it on in production.
    const devOtp = process.env.NODE_ENV !== "production" ? r.data.otp : undefined;
    return { ref: r.data.otp_ref_id, devOtp };
  },

  async verify(mobile, otp, ref) {
    try {
      const r = await call<{ otp_verification_token: string }>("PUT", "/tools/kyc/mobile/otp/verify", {
        initiator_id: env("EKO_INITIATOR_ID"),
        mobile,
        otp,
        otp_ref_id: ref,
      });
      if (r.status === 0 && r.data?.otp_verification_token) return { ok: true };
      // 303 = expired; wrong codes come back as e.g. 302 / 1542 with invalid_params.otp
      if (r.status === 303) return { ok: false, reason: "expired" };
      if (r.status === 302 || r.invalid_params?.otp) return { ok: false, reason: "wrong" };
      return { ok: false, reason: "provider_error" };
    } catch {
      return { ok: false, reason: "provider_error" };
    }
  },
};
