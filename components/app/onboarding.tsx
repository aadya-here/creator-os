"use client";

import { m } from "motion/react";
import { useState, useTransition } from "react";
import { chooseRole, finishOnboarding, saveBusinessLead } from "@/app/app/actions";
import { appCopy } from "@/lib/app/copy";
import type { Kind } from "@/lib/app/plans";
import { Logo } from "../landing/nav";
import { useLang } from "../landing/providers";
import { errText, input } from "../ui";

type Step = "role" | "language" | "deal" | "business";
const enter = { initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 } };
const BUDGETS = ["under_1l", "1l_5l", "5l_20l", "over_20l"] as const;

/** Role (if no workspace yet) → language → first deal, or company details for a business. */
export function Onboarding({ kind: savedKind, suggested }: { kind: Kind | null; suggested: Kind | null }) {
  const { lang, setLang } = useLang();
  const t = appCopy[lang];
  const o = t.onboarding;
  const [kind, setKind] = useState<Kind | null>(savedKind ?? suggested);
  const [step, setStep] = useState<Step>(savedKind ? "language" : "role");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [biz, setBiz] = useState({ company: "", website: "", budget: "", phone: "" });

  const pickRole = () =>
    kind &&
    start(async () => {
      setError(null);
      const r = await chooseRole(kind);
      if (r.ok) setStep("language");
      else setError(t.errors.server);
    });

  const sendBiz = () =>
    start(async () => {
      setError(null);
      const r = await saveBusinessLead({ ...biz, locale: lang });
      if (r && !r.ok) setError(errText(t, r.error));
    });

  return (
    <>
      <Logo />
      {step === "role" && (
        <m.section key="role" {...enter} className="mt-12">
          <h1 className="font-display text-3xl font-extrabold">{o.roleTitle}</h1>
          <p className="mt-2 text-ink-soft">{o.roleSub}</p>
          <div role="radiogroup" aria-label={o.roleTitle} className="mt-8 space-y-3">
            {(["creator", "agency", "business"] as const).map((k) => (
              <button
                key={k}
                role="radio"
                aria-checked={kind === k}
                onClick={() => setKind(k)}
                className={`flex min-h-20 w-full items-start justify-between gap-3 rounded-3xl border-2 bg-paper px-5 py-4 text-left ${kind === k ? "border-ink" : "border-line"}`}
              >
                <span>
                  <span className="block text-lg font-bold">{o.roles[k].title}</span>
                  <span className="mt-0.5 block text-sm text-ink-soft">{o.roles[k].sub}</span>
                  <span className="mt-2 inline-block rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-bold">{o.roles[k].trial}</span>
                </span>
                <span aria-hidden className="pt-1">{kind === k ? "●" : "○"}</span>
              </button>
            ))}
          </div>
          {error && <p role="alert" className="mt-4 text-sm font-semibold text-late">{error}</p>}
          <button disabled={!kind || pending} onClick={pickRole} className="mt-8 min-h-14 w-full rounded-2xl bg-coral font-bold text-on-primary disabled:opacity-50">
            {o.continue}
          </button>
        </m.section>
      )}

      {step === "language" && (
        <m.section key="language" {...enter} className="mt-12">
          <h1 className="font-display text-3xl font-extrabold">{o.langTitle}</h1>
          <div role="radiogroup" aria-label={o.langTitle} className="mt-8 space-y-3">
            {([["hi", "हिंदी"], ["en", "English"]] as const).map(([value, label]) => (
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
          <button onClick={() => setStep(kind === "business" ? "business" : "deal")} className="mt-8 min-h-14 w-full rounded-2xl bg-ink font-bold text-cream">
            {o.continue}
          </button>
        </m.section>
      )}

      {step === "deal" && (
        <m.section key="deal" {...enter} className="mt-12">
          <h1 className="font-display text-3xl font-extrabold">{o.dealTitle}</h1>
          <p className="mt-2 text-ink-soft">{o.dealSub}</p>
          <div className="mt-8 space-y-3">
            <button disabled={pending} onClick={() => start(() => finishOnboarding(lang, true))} className="min-h-14 w-full rounded-2xl bg-coral font-bold text-on-primary disabled:opacity-60">
              {o.yes}
            </button>
            <button disabled={pending} onClick={() => start(() => finishOnboarding(lang, false))} className="min-h-14 w-full rounded-2xl border border-line font-semibold disabled:opacity-60">
              {o.no}
            </button>
          </div>
        </m.section>
      )}

      {step === "business" && (
        <m.section key="business" {...enter} className="mt-12">
          <h1 className="font-display text-3xl font-extrabold">{o.bizTitle}</h1>
          <p className="mt-2 text-ink-soft">{o.bizSub}</p>
          <form
            className="mt-8 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              sendBiz();
            }}
          >
            <label className="block">
              <span className="mb-1.5 block text-sm font-bold">{o.company}</span>
              <input required maxLength={120} value={biz.company} onChange={(e) => setBiz({ ...biz, company: e.target.value })} className={input} autoComplete="organization" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-bold">{o.website}</span>
              <input maxLength={200} value={biz.website} onChange={(e) => setBiz({ ...biz, website: e.target.value })} className={input} inputMode="url" />
            </label>
            <fieldset>
              <legend className="mb-1.5 text-sm font-bold">{o.budget}</legend>
              <div className="grid grid-cols-2 gap-2">
                {BUDGETS.map((b) => (
                  <button
                    type="button"
                    key={b}
                    aria-pressed={biz.budget === b}
                    onClick={() => setBiz({ ...biz, budget: b })}
                    className={`min-h-12 rounded-2xl border-2 px-3 text-sm font-semibold ${biz.budget === b ? "border-ink bg-ink text-cream" : "border-line bg-paper"}`}
                  >
                    {o.budgets[b]}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="block">
              <span className="mb-1.5 block text-sm font-bold">{o.phone}</span>
              <input required value={biz.phone} onChange={(e) => setBiz({ ...biz, phone: e.target.value })} className={input} inputMode="tel" autoComplete="tel" placeholder="98765 43210" />
            </label>
            {error && <p role="alert" className="text-sm font-semibold text-late">{error}</p>}
            <button disabled={pending} className="min-h-14 w-full rounded-2xl bg-coral font-bold text-on-primary disabled:opacity-60">
              {o.bizSave}
            </button>
          </form>
        </m.section>
      )}
    </>
  );
}
