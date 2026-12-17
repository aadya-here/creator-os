"use client";

import { m } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { saveLocale } from "@/app/app/actions";
import { LangToggle, Logo } from "../landing/nav";
import { authCopy } from "../auth/copy";
import { useT } from "../ui";
import { ThemeToggle } from "../theme-toggle";
import type { Plan } from "@/lib/app/plans";
import { registerPwa } from "./pwa";
import { TrialEndedBanner, TrialPill, TrialProvider } from "./trial";

const I = {
  pipeline: "M4 5h16M4 12h16M4 19h10",
  calendar: "M5 6h14v14H5zM5 10h14M9 3v5M15 3v5",
  income: "M7 5h11M7 9h11M7 5c8 0 8 8 0 8h-1l8 7",
  brands: "M4 9l2-5h12l2 5v2H4zM6 11v9h12v-9M10 20v-5h4v5",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  bell: "M6 17V11a6 6 0 0112 0v6l2 2H4zM10 21h4",
  archive: "M4 5h16v4H4zM6 9v10h12V9M10 13h4",
  settings: "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3",
};
const Icon = ({ d, on }: { d: string; on?: boolean }) => (
  <svg viewBox="0 0 24 24" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth={on ? 2.4 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);

const TABS = [
  { key: "pipeline", href: "/app" },
  { key: "calendar", href: "/app/calendar" },
  { key: "income", href: "/app/income" },
  { key: "brands", href: "/app/brands" },
  { key: "more", href: "/app/more" },
] as const;

// Screens with one job get no tab bar on phones
const FOCUSED = ["/app/onboarding", "/app/deals/new"];
const isFocused = (p: string) => FOCUSED.includes(p) || /^\/app\/deals\/[^/]+\/(contract|invoice)$/.test(p);

export function AppShell({ savedLocale, unread, plan, enforced, demo = false, base = "/app", children }: { savedLocale: "en" | "hi"; unread: number; plan: Plan; enforced: boolean; demo?: boolean; base?: string; children: React.ReactNode }) {
  const { t, lang } = useT();
  const raw = usePathname();
  const path = base !== "/app" && raw.startsWith(base) ? `/app${raw.slice(base.length)}` : raw; // the demo lives under /demo/<role>
  const onboarding = path === "/app/onboarding";
  const tabs = !isFocused(path);
  const active = (href: string) => (href === "/app" ? path === "/app" || path.startsWith("/app/deals") : path.startsWith(href));

  useEffect(() => { if (!demo) registerPwa(); }, [demo]);
  // Keep the saved language in step with the toggle, so it follows the person to a new phone.
  useEffect(() => {
    if (lang !== savedLocale && !onboarding && !demo) void saveLocale(lang).catch(() => {});
  }, [lang, savedLocale, onboarding, demo]);

  return (
    <TrialProvider plan={plan} enforced={enforced}>
    <div className={onboarding ? "" : "lg:pl-64"}>
      {!onboarding && (
        <aside className={`fixed ${demo ? "top-11" : "top-0"} bottom-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-paper px-4 py-6 lg:flex`}>
          <div className="flex flex-wrap items-center gap-x-2 px-3"><Link href="/app" className="inline-flex min-h-11 items-center"><Logo /></Link><TrialPill /></div>
          <Link href="/app/deals/new" className="mt-6 flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-coral font-bold text-on-primary">
            <span aria-hidden className="text-xl leading-none">+</span> {t.pipeline.add}
          </Link>
          <nav aria-label="Main" className="mt-6 space-y-1">
            {[...TABS.slice(0, 4), { key: "archive", href: "/app/archive" }, { key: "notifications", href: "/app/notifications" }, { key: "settings", href: "/app/settings" }].map((tab) => {
              const on = active(tab.href);
              const label = (t.tabs as Record<string, string>)[tab.key] ?? (t.nav as Record<string, string>)[tab.key];
              return (
                <Link key={tab.key} href={tab.href} aria-current={on ? "page" : undefined} className={`flex min-h-11 items-center gap-3 rounded-2xl px-3 font-semibold ${on ? "bg-ink text-cream" : "text-ink-soft hover:bg-ink/5"}`}>
                  <Icon d={I[(tab.key === "notifications" ? "bell" : tab.key) as keyof typeof I]} on={on} />
                  {label}
                  {tab.key === "notifications" && unread > 0 && <span className="ml-auto rounded-full bg-coral px-2 py-0.5 text-xs text-on-primary">{unread}</span>}
                </Link>
              );
            })}
          </nav>
          <div className="mt-auto space-y-2 px-1"><LangToggle large /><ThemeToggle labels={t.more.theme} /></div>
        </aside>
      )}

      <main className={`mx-auto w-full max-w-md px-5 pt-3 ${tabs ? "pb-32" : "pb-10"} lg:max-w-6xl lg:px-10 lg:pt-8 lg:pb-12`}>
        {!onboarding && (
          <header className="mb-3 flex items-start justify-between gap-2 lg:hidden">
            <div className="min-w-0">
              <Link href="/app" className="flex min-h-11 items-center"><Logo /></Link>
              <TrialPill className="-mt-1 min-h-8" />
            </div>
            <div className="flex items-center gap-2 pt-0.5">
              <Link href="/app/notifications" aria-label={t.nav.notifications} className="relative grid size-11 place-items-center rounded-full bg-ink/5">
                <Icon d={I.bell} />
                {unread > 0 && <span className="absolute -top-0.5 -right-0.5 grid size-5 place-items-center rounded-full bg-coral text-[11px] font-bold text-on-primary">{unread}</span>}
              </Link>
              <LangToggle large />
            </div>
          </header>
        )}
        <TrialEndedBanner />
        {children}
      </main>

      {tabs && !onboarding && (
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
          <ul className="mx-auto grid max-w-md grid-cols-5">
            {TABS.map((tab) => {
              const on = active(tab.href);
              return (
                <li key={tab.key}>
                  <Link href={tab.href} aria-current={on ? "page" : undefined} className={`relative flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${on ? "text-ink" : "text-ink-soft"}`}>
                    {on && <m.span layoutId="tab-mark" className="absolute top-0 h-1 w-8 rounded-full bg-coral" />}
                    <Icon d={I[tab.key]} on={on} />
                    {t.tabs[tab.key]}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
    </TrialProvider>
  );
}

export function SetupPending() {
  const { t, lang } = useT();
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 text-center">
      <h1 className="font-display text-2xl font-extrabold">{t.errors.setupTitle}</h1>
      <p className="mt-2 text-ink-soft">{t.errors.setupBody}</p>
      <form action="/auth/signout" method="post" className="mt-6">
        <button className="min-h-12 rounded-2xl border border-line px-6 font-semibold">{authCopy[lang].app.signout}</button>
      </form>
    </div>
  );
}
