"use client";

import Link from "next/link";
import type { Plan } from "@/lib/app/plans";
import { authCopy } from "../auth/copy";
import { LangToggle, Logo } from "../landing/nav";
import { ThemeToggle } from "../theme-toggle";
import { card, useT } from "../ui";
import { TrialPill, TrialProvider } from "./trial";

/** A business account's whole app in v1 (D11): we onboard businesses by hand. */
export function BusinessHome({ plan }: { plan: Plan }) {
  const { t, lang } = useT();
  const b = t.business;
  return (
    <TrialProvider plan={plan} enforced={false}>
      <div className="mx-auto w-full max-w-2xl px-5 pt-3 pb-12 lg:pt-8">
        <header className="flex items-center justify-between gap-2">
          <Logo />
          <TrialPill />
        </header>
        <section className="mt-10">
          <h1 className="font-display text-3xl font-extrabold lg:text-4xl">{b.title}</h1>
          <p className="mt-3 text-lg text-ink-soft">{b.body}</p>
          <p className="mt-4 inline-block rounded-2xl bg-accent-soft px-4 py-2 text-sm font-semibold">{b.trialNote}</p>
        </section>
        <section aria-labelledby="next" className={`${card} mt-8`}>
          <h2 id="next" className="font-display text-xl font-extrabold">{b.next}</h2>
          <ol className="mt-4 space-y-3">
            {b.steps.map((s, i) => (
              <li key={s} className="flex gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-on-primary">{i + 1}</span>
                <span className="pt-1">{s}</span>
              </li>
            ))}
          </ol>
        </section>
        <Link href="/demo/business" className="mt-6 flex min-h-12 items-center justify-center rounded-2xl border-2 border-ink font-bold">{b.demo} →</Link>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
          <div className="flex flex-wrap gap-2"><LangToggle large /><ThemeToggle labels={t.more.theme} /></div>
          <form action="/auth/signout" method="post">
            <button className="min-h-11 rounded-2xl px-4 font-semibold text-ink-soft">{authCopy[lang].app.signout}</button>
          </form>
        </div>
      </div>
    </TrialProvider>
  );
}
