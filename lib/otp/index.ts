import "server-only";
import crypto from "node:crypto";
import { ekoProvider } from "./eko";
import { OTP_LENGTH, type OtpProvider } from "./types";

/** Local-only provider: prints the code to the server console. Refuses to run in production. */
const devCodes = new Map<string, string>();
const devProvider: OtpProvider = {
  name: "dev",
  async send(mobile) {
    const otp = String(crypto.randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, "0");
    const ref = crypto.randomUUID();
    devCodes.set(ref, `${mobile}:${otp}`);
    console.log(`[otp:dev] code for ${mobile.slice(0, 2)}******${mobile.slice(-2)} is ${otp}`);
    return { ref, devOtp: otp };
  },
  async verify(mobile, otp, ref) {
    return devCodes.get(ref) === `${mobile}:${otp}` ? { ok: true } : { ok: false, reason: "wrong" };
  },
};

export function otpProvider(): OtpProvider {
  const name = process.env.OTP_PROVIDER ?? "eko";
  if (name === "dev") {
    if (process.env.NODE_ENV === "production") throw new Error("OTP_PROVIDER=dev is not allowed in production");
    return devProvider;
  }
  return ekoProvider;
}

export { OTP_LENGTH } from "./types";
