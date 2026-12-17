"use client";

import { m } from "motion/react";
import { useState, useTransition } from "react";
import { finishOnboarding } from "@/app/app/actions";
import { appCopy } from "@/lib/app/copy";
import { Logo } from "../landing/nav";
import { useLang } from "../landing/providers";

export function Onboarding() {
  const { lang, setLang } = useLang();
  const t = appCopy[lang];
  const [step, setStep] = useState<"language" | "deal">("language");
  const [pending, start] = useTransition();

  return (
    <>
      <Logo />
      {step === "language" ? (
        <m.section key="language" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mt-12">
          <h1 className="font-display text-3xl font-extrabold">{t.onboarding.langTitle}</h1>
          <div role="radiogroup" aria-label={t.onboarding.langTitle} className="mt-8 space-y-3">
            {([["hi", "हिंदी / Hinglish"], ["en", "English"]] as const).map(([value, label]) => (
              <button
                key={value}
                role="radio"
                aria-checked={lang === value}
                onClick={() => setLang(value)}
                className={`flex min-h-16 w-full items-center justify-between rounded-3xl border-2 bg-paper px-5 text-lg font-bold ${lang === value ? "border-ink" : "border-line"}`}
              >
                {label}
                <span aria-hidden>{lang === value ? "●" : "○"}</span>
              </button>
            ))}
          </div>
          <button onClick={() => setStep("deal")} className="mt-8 min-h-14 w-full rounded-2xl bg-ink font-bold text-cream">
            {t.onboarding.continue}
          </button>
        </m.section>
      ) : (
        <m.section key="deal" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mt-12">
          <h1 className="font-display text-3xl font-extrabold">{t.onboarding.dealTitle}</h1>
          <p className="mt-2 text-ink-soft">{t.onboarding.dealSub}</p>
          <div className="mt-8 space-y-3">
            <button disabled={pending} onClick={() => start(() => finishOnboarding(lang, true))} className="min-h-14 w-full rounded-2xl bg-coral font-bold text-on-primary disabled:opacity-60">
              {t.onboarding.yes}
            </button>
            <button disabled={pending} onClick={() => start(() => finishOnboarding(lang, false))} className="min-h-14 w-full rounded-2xl border border-line font-semibold disabled:opacity-60">
              {t.onboarding.no}
            </button>
          </div>
        </m.section>
      )}
    </>
  );
}
