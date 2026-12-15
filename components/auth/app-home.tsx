"use client";

import { AnimatePresence, m } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LangToggle, Logo } from "../landing/nav";
import { useLang } from "../landing/providers";
import { authCopy } from "./copy";
import { PhoneEmailButton } from "./phone-email-button";

export function AppHome({ name, phone }: { name: string; phone: string | null }) {
  const { lang } = useLang();
  const t = authCopy[lang];
  const router = useRouter();
  const [hideLink, setHideLink] = useState(false);

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-5 pb-8">
      <header className="flex items-center justify-between">
        <Logo />
        <LangToggle />
      </header>
      <h1 className="mt-10 font-display text-3xl font-extrabold">{t.app.hi(name)}</h1>
      <p className="mt-2 text-ink-soft">{t.app.soon}</p>

      <AnimatePresence>
        {!phone && !hideLink && (
          <m.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="mt-8 rounded-[1.75rem] border border-line bg-paper p-5">
            <h2 className="font-display text-xl font-bold">{t.app.linkTitle}</h2>
            <p className="mt-1 mb-4 text-sm text-ink-soft">{t.app.linkBody}</p>
            <PhoneEmailButton purpose="link" onVerified={() => router.refresh()} />
            <button onClick={() => setHideLink(true)} className="mt-2 min-h-11 w-full text-sm font-semibold text-ink-soft">
              {t.app.linkLater}
            </button>
          </m.section>
        )}
      </AnimatePresence>

      {phone && (
        <p className="mt-8 flex items-center gap-2 rounded-2xl bg-mint/15 px-4 py-3 font-semibold">
          ✓ {t.app.linked} · +91 {phone.slice(0, 5)} {phone.slice(5)}
        </p>
      )}

      <form action="/auth/signout" method="post" className="mt-auto pt-10">
        <button className="min-h-12 w-full rounded-2xl border border-line font-semibold">{t.app.signout}</button>
      </form>
    </div>
  );
}
