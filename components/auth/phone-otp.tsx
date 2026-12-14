"use client";

import { AnimatePresence, m } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useLang } from "../landing/providers";
import { authCopy } from "./copy";

const LEN = 4;

async function post(url: string, body: object) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return (await res.json().catch(() => ({ ok: false, error: "server_error" }))) as {
    ok: boolean;
    error?: string;
    retryIn?: number;
    resendIn?: number;
    devOtp?: string;
    next?: string;
  };
}

/**
 * Phone → SMS code → verified. Used for both sign-in and linking a phone to a Google account.
 * The provider (Eko) generates and checks the code; our API only relays it.
 */
export function PhoneOtp({
  purpose,
  next,
  onVerified,
  submitLabel,
}: {
  purpose: "signin" | "link";
  next?: string;
  onVerified: (res: { next?: string }) => void;
  submitLabel?: string;
}) {
  const { lang } = useLang();
  const t = authCopy[lang];
  const [step, setStep] = useState<"phone" | "code" | "done">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [devOtp, setDevOtp] = useState<string | undefined>();
  const codeRef = useRef<HTMLInputElement>(null);

  const digits = phone.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  const validPhone = /^[6-9]\d{9}$/.test(digits);
  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000));

  useEffect(() => {
    if (step !== "code" || wait === 0) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [step, wait]);

  const fail = (key?: string) => {
    setError(t.errors[key ?? "server_error"] ?? t.errors.server_error);
    setShake((s) => s + 1);
  };

  const send = async () => {
    if (!validPhone) return fail("invalid_phone");
    setBusy(true);
    setError(null);
    try {
      const r = await post("/api/auth/otp/send", { phone: digits, purpose });
      if (!r.ok) {
        if (r.error === "too_soon" && r.retryIn) setResendAt(Date.now() + r.retryIn * 1000);
        // a code was already sent recently: let them type it
        if (r.error === "too_soon" && step === "phone") setStep("code");
        else return fail(r.error);
      } else {
        setDevOtp(r.devOtp);
        setResendAt(Date.now() + (r.resendIn ?? 30) * 1000);
        setNow(Date.now());
        setCode("");
        setStep("code");
      }
      requestAnimationFrame(() => codeRef.current?.focus());
      // Chrome on Android can read the SMS code for us.
      if ("OTPCredential" in window) {
        const ac = new AbortController();
        setTimeout(() => ac.abort(), 60_000);
        navigator.credentials
          // @ts-expect-error WebOTP is not in the TS DOM lib
          .get({ otp: { transport: ["sms"] }, signal: ac.signal })
          .then((c) => {
            const otp = (c as unknown as { code?: string } | null)?.code;
            if (otp) enterCode(otp);
          })
          .catch(() => {});
      }
    } catch {
      fail("network");
    } finally {
      setBusy(false);
    }
  };

  const verify = async (value: string) => {
    setBusy(true);
    setError(null);
    try {
      const r = await post("/api/auth/otp/verify", { phone: digits, otp: value, purpose, next });
      if (!r.ok) {
        setCode("");
        return fail(r.error);
      }
      setStep("done");
      setTimeout(() => onVerified({ next: r.next }), 700);
    } catch {
      fail("network");
    } finally {
      setBusy(false);
    }
  };

  // Auto-submit when the last digit lands (typed, pasted or autofilled).
  const enterCode = (raw: string) => {
    const v = raw.replace(/\D/g, "").slice(0, LEN);
    setCode(v);
    setError(null);
    if (v.length === LEN) void verify(v);
  };

  return (
    <m.div key={shake} animate={shake ? { x: [0, -8, 8, -5, 5, 0] } : undefined} transition={{ duration: 0.35 }}>
      <AnimatePresence mode="wait" initial={false}>
        {step === "phone" && (
          <m.form
            key="phone"
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <label className="block text-sm font-semibold" htmlFor={`phone-${purpose}`}>
              {t.phone}
            </label>
            <div className="mt-1.5 flex items-center rounded-2xl border-2 border-line bg-paper pl-4 transition-colors focus-within:border-ink">
              <span className="font-semibold text-ink-soft">🇮🇳 +91</span>
              <input
                id={`phone-${purpose}`}
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="98765 43210"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setError(null);
                }}
                className="min-h-14 w-full bg-transparent px-3 text-lg font-semibold tracking-wide outline-none placeholder:font-normal placeholder:text-ink-soft/40"
              />
            </div>
            <m.button
              whileTap={{ scale: 0.97 }}
              disabled={busy || !validPhone}
              className="mt-3 min-h-14 w-full rounded-2xl bg-ink text-base font-semibold text-cream transition-opacity disabled:opacity-40"
            >
              {busy ? t.sending : (submitLabel ?? t.sendCode)}
            </m.button>
          </m.form>
        )}

        {step === "code" && (
          <m.div key="code" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }}>
            <p className="text-lg font-bold">{t.codeTitle}</p>
            <p className="mt-0.5 text-sm text-ink-soft">
              {t.codeSent} +91 {digits.slice(0, 5)} {digits.slice(5)} ·{" "}
              <button
                type="button"
                onClick={() => {
                  setStep("phone");
                  setError(null);
                }}
                className="min-h-8 font-semibold text-ink underline underline-offset-2"
              >
                {t.change}
              </button>
            </p>

            {/* One real input (so SMS autofill and paste work), drawn as 4 boxes */}
            <div className="relative mt-4" onClick={() => codeRef.current?.focus()}>
              <input
                ref={codeRef}
                value={code}
                onChange={(e) => enterCode(e.target.value)}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={LEN}
                aria-label={t.codeTitle}
                disabled={busy}
                className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
              />
              <div className="grid grid-cols-4 gap-2.5" aria-hidden>
                {Array.from({ length: LEN }).map((_, i) => {
                  const ch = code[i];
                  const active = i === code.length && !busy;
                  return (
                    <div
                      key={i}
                      className={`grid h-16 place-items-center rounded-2xl border-2 bg-paper font-display text-3xl font-extrabold transition-colors ${
                        active ? "border-ink" : ch ? "border-ink/30" : "border-line"
                      }`}
                    >
                      <AnimatePresence mode="popLayout">
                        {ch ? (
                          <m.span key={ch + i} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 500, damping: 22 }}>
                            {ch}
                          </m.span>
                        ) : active ? (
                          <m.span key="caret" className="h-7 w-0.5 bg-ink" animate={{ opacity: [1, 0, 1] }} transition={{ repeat: Infinity, duration: 1 }} />
                        ) : null}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 flex min-h-11 items-center justify-between text-sm">
              {busy ? (
                <span className="font-semibold text-ink-soft">{t.verifying}</span>
              ) : wait > 0 ? (
                <span className="text-ink-soft">{t.resendIn(wait)}</span>
              ) : (
                <button type="button" onClick={() => void send()} className="min-h-11 font-semibold text-coral">
                  ↻ {t.resend}
                </button>
              )}
              {devOtp && (
                <span className="rounded-full bg-marigold/25 px-2.5 py-1 text-xs font-bold text-[#8a5a00]">
                  {t.devHint} {devOtp}
                </span>
              )}
            </div>
          </m.div>
        )}

        {step === "done" && (
          <m.div key="done" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center py-6">
            <svg viewBox="0 0 52 52" className="size-16">
              <m.circle cx="26" cy="26" r="24" fill="var(--color-mint)" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 18 }} />
              <m.path
                d="M15 27 l7 7 l15 -16"
                fill="none"
                stroke="white"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ delay: 0.2, duration: 0.35 }}
              />
            </svg>
            <p className="mt-3 font-display text-xl font-bold">{t.verified}</p>
          </m.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {error && (
          <m.p role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 text-sm font-semibold text-coral">
            {error}
          </m.p>
        )}
      </AnimatePresence>
    </m.div>
  );
}
