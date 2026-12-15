"use client";

import { AnimatePresence, m } from "motion/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useLang } from "../landing/providers";
import { authCopy } from "./copy";

const CLIENT_ID = process.env.NEXT_PUBLIC_PHONE_EMAIL_CLIENT_ID;
const PE_ORIGIN = "https://auth.phone.email";

/**
 * Phone sign-in via phone.email, without their injected button script.
 * Same protocol their sign_in_button_v1.js uses: open auth.phone.email/log-in in a popup
 * (optionally pre-filled with the number), then receive { flag_phone: "1", user_json_url }
 * by postMessage. Our server fetches and checks user_json_url; the browser never decides the number.
 */
export function PhoneEmailButton({
  purpose,
  next,
  onVerified,
}: {
  purpose: "signin" | "link";
  next?: string;
  onVerified: (res: { next?: string }) => void;
}) {
  const { lang } = useLang();
  const t = authCopy[lang];
  const [phone, setPhone] = useState("");
  const [state, setState] = useState<"idle" | "waiting" | "checking" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const handled = useRef(new Set<string>());
  const popup = useRef<Window | null>(null);

  const digits = phone.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  const digitsRef = useRef("");
  const valid = /^[6-9]\d{9}$/.test(digits);

  const verify = useEffectEvent(async (user_json_url: string) => {
    if (handled.current.has(user_json_url)) return; // ignore duplicate messages
    handled.current.add(user_json_url);
    popup.current?.close();
    setState("checking");
    setError(null);
    try {
      const res = await fetch("/api/auth/phone", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ user_json_url, purpose, next, expected_phone: digitsRef.current }),
      });
      const r = (await res.json().catch(() => ({ ok: false, error: "server_error" }))) as { ok: boolean; error?: string; next?: string };
      if (!r.ok) {
        setState("idle");
        setError(t.errors[r.error ?? "server_error"] ?? t.errors.server_error);
        return;
      }
      setState("done");
      setTimeout(() => onVerified({ next: r.next }), 700);
    } catch {
      setState("idle");
      setError(t.errors.network);
    }
  });

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== PE_ORIGIN) return;
      const data = e.data as { flag_phone?: string | number; user_json_url?: string } | null;
      if (String(data?.flag_phone) === "1" && typeof data?.user_json_url === "string") void verify(data.user_json_url);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // If the person closes the popup without finishing, drop back to idle.
  useEffect(() => {
    if (state !== "waiting") return;
    const id = setInterval(() => {
      if (popup.current?.closed) setState((s) => (s === "waiting" ? "idle" : s));
    }, 600);
    return () => clearInterval(id);
  }, [state]);

  const start = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return setError(t.errors.invalid_phone);
    setError(null);
    digitsRef.current = digits;
    handled.current.clear();
    const params = new URLSearchParams({ client_id: CLIENT_ID!, auth_type: "8", origin: window.location.href, user_phone_no: digits });
    const w = 500, h = 560;
    const left = Math.max(0, (window.screen.width - w) / 2), top = Math.max(0, (window.screen.height - h) / 2);
    popup.current = window.open(`${PE_ORIGIN}/log-in?${params}`, "peLoginWindow", `width=${w},height=${h},left=${left},top=${top},toolbar=0,menubar=0,location=0`);
    if (!popup.current) return setError(t.errors.popup_blocked);
    setState("waiting");
  };

  if (!CLIENT_ID) {
    return <p className="rounded-xl bg-marigold/20 px-4 py-3 text-sm font-semibold text-[#8a5a00]">{t.notConfigured}</p>;
  }

  return (
    <div>
      <AnimatePresence mode="wait" initial={false}>
        {state === "checking" || state === "done" ? (
          <m.div key="status" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="flex min-h-[132px] items-center justify-center gap-3">
            {state === "checking" ? (
              <>
                <m.span className="size-5 rounded-full border-2 border-ink/20 border-t-ink" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.8, ease: "linear" }} />
                <span className="font-semibold text-ink-soft">{t.checking}</span>
              </>
            ) : (
              <>
                <svg viewBox="0 0 52 52" className="size-10">
                  <m.circle cx="26" cy="26" r="24" fill="var(--color-mint)" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 18 }} />
                  <m.path d="M15 27 l7 7 l15 -16" fill="none" stroke="white" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.2, duration: 0.35 }} />
                </svg>
                <span className="font-display text-xl font-bold">{t.verified}</span>
              </>
            )}
          </m.div>
        ) : (
          <m.form key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onSubmit={start} noValidate>
            <label htmlFor={`pe-phone-${purpose}`} className="block text-sm font-semibold">
              {t.phone}
            </label>
            <div className="mt-1.5 flex items-center rounded-2xl border-2 border-line bg-paper pl-4 transition-colors focus-within:border-ink">
              <span className="shrink-0 font-semibold whitespace-nowrap text-ink-soft">🇮🇳 +91</span>
              <input
                id={`pe-phone-${purpose}`}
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
              disabled={!valid}
              className="mt-3 min-h-14 w-full rounded-2xl bg-ink text-base font-semibold text-cream transition-opacity disabled:opacity-40"
            >
              {state === "waiting" ? t.waiting : t.sendCode}
            </m.button>
            <p className="mt-2 text-center text-xs text-ink-soft">{state === "waiting" ? t.waitingNote : t.phoneNote}</p>
          </m.form>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {error && (
          <m.p role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 text-sm font-semibold text-coral">
            {error}
          </m.p>
        )}
      </AnimatePresence>
    </div>
  );
}
