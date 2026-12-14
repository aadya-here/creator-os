/** A phone OTP provider: it generates, sends and checks the code itself. Swappable via OTP_PROVIDER. */
export interface OtpProvider {
  name: string;
  /** Sends a code to a 10-digit Indian mobile. Returns the provider's reference for the later verify call. */
  send(mobile: string): Promise<{ ref: string; devOtp?: string }>;
  verify(mobile: string, otp: string, ref: string): Promise<OtpVerifyResult>;
}

export type OtpVerifyResult = { ok: true } | { ok: false; reason: "wrong" | "expired" | "provider_error" };

export const OTP_LENGTH = 4; // Eko sends 4-digit codes (confirmed against their sandbox)
