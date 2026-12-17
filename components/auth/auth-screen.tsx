"use client";

import { m } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { LangToggle, Logo } from "../landing/nav";
import { useLang } from "../landing/providers";
import { authCopy } from "./copy";
import { PhoneEmailButton } from "./phone-email-button";

export function AuthScreen({ variant, next, error }: { variant: "signin" | "signup"; next: string; error?: string }) {
  const { lang } = useLang();
  const t = authCopy[lang];
  const v = t[variant];
  const router = useRouter();
  const [googleBusy, setGoogleBusy] = useState(false);

  const google = async () => {
    setGoogleBusy(true);
    const { error: e } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (e) setGoogleBusy(false);
  };

  return (
    <div className="relative flex min-h-dvh flex-col px-5 pt-5 pb-8">
      <div aria-hidden className="absolute inset-0 -z-10" style={{ background: "radial-gradient(60% 40% at 90% 0%, rgba(255,177,31,0.3), transparent 70%), radial-gradient(50% 35% at 0% 100%, rgba(230,51,122,0.15), transparent 70%)" }} />
      <header className="mx-auto flex w-full max-w-md items-center justify-between">
        <Link href="/" aria-label="Kolabo home" className="inline-flex min-h-11 items-center"><Logo /></Link>
        <LangToggle large />
      </header>

      <m.main initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} className="mx-auto mt-12 w-full max-w-md flex-1">
        <h1 className="font-display text-4xl font-extrabold tracking-tight">{v.title}</h1>
        <p className="mt-2 text-lg text-ink-soft">{v.sub}</p>
        {error && <p role="alert" className="mt-4 rounded-xl bg-late-soft px-4 py-3 text-sm font-semibold text-late">{t.errors[error] ?? t.errors.server_error}</p>}

        <m.button whileTap={{ scale: 0.97 }} onClick={google} disabled={googleBusy} className="mt-8 flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl border-2 border-line bg-paper text-base font-semibold disabled:opacity-60">
          <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
            <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
          </svg>
          {t.google}
        </m.button>

        <div className="my-6 flex items-center gap-3 text-sm text-ink-soft">
          <span className="h-px flex-1 bg-line" />{t.or}<span className="h-px flex-1 bg-line" />
        </div>

        <PhoneEmailButton purpose="signin" next={next} onVerified={(r) => { router.replace(r.next ?? next); router.refresh(); }} />

        <p className="mt-8 text-center text-[15px] text-ink-soft">
          {v.switch}{" "}
          <Link href={`/${variant === "signin" ? "signup" : "login"}${next !== "/app" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-ink underline underline-offset-4">{v.switchLink}</Link>
        </p>
        {next === "/app" && <Link href="/demo" className="mt-2 flex min-h-11 items-center justify-center text-center text-[15px] font-semibold text-ink-soft underline underline-offset-4">{t.demo} →</Link>}
      </m.main>
      <p className="mx-auto mt-8 max-w-md text-center text-xs text-ink-soft">{t.terms}</p>
    </div>
  );
}
