"use client";

import Link from "next/link";
import { LangToggle, Logo } from "../landing/nav";
import { Providers } from "../landing/providers";
import { ThemeToggle } from "../theme-toggle";
import { useT } from "../ui";

const ROLES = ["creator", "agency", "business"] as const;
const ART = { creator: "🎬", agency: "🧑‍🤝‍🧑", business: "🛍️" };

function Picker() {
  const { t } = useT();
  const d = t.demo;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-4xl flex-col px-5 py-6 lg:py-10">
      <header className="flex items-center justify-between gap-3">
        <Link href="/" aria-label="Kolabo home" className="inline-flex min-h-11 items-center"><Logo /></Link>
        <LangToggle large />
      </header>
      <h1 className="mt-10 font-display text-4xl font-extrabold text-balance lg:text-5xl">{d.pickTitle}</h1>
      <p className="mt-3 max-w-xl text-lg text-ink-soft">{d.pickSub}</p>
      <ul className="mt-8 grid gap-4 md:grid-cols-3">
        {ROLES.map((r) => (
          <li key={r}>
            <Link href={`/demo/${r}`} className="group flex h-full min-h-44 flex-col rounded-3xl border border-line bg-paper p-6 transition-transform hover:-translate-y-1">
              <span aria-hidden className="text-4xl">{ART[r]}</span>
              <span className="mt-4 font-display text-2xl font-extrabold">{d.roles[r].title}</span>
              <span className="mt-1 text-ink-soft">{d.roles[r].sub}</span>
              <span className="mt-auto inline-flex items-center gap-1 pt-5 font-bold">{d.open} <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span></span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-10"><ThemeToggle labels={t.more.theme} /></div>
    </main>
  );
}

export function DemoPicker() {
  return (
    <Providers defaultLang="en">
      <Picker />
    </Providers>
  );
}
