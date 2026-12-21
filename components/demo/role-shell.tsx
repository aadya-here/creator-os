"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Plan } from "@/lib/app/plans";
import { TrialPill, TrialProvider } from "../app/trial";
import { LangToggle, Logo } from "../landing/nav";
import { ThemeToggle } from "../theme-toggle";
import { useT } from "../ui";

export type NavItem = { href: string; label: string; icon: string };
const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
export const ICONS = {
  roster: "M8 11a3 3 0 100-6 3 3 0 000 6zM2 20a6 6 0 0112 0M17 11a3 3 0 100-6M22 20a6 6 0 00-5-5.9",
  pipeline: "M4 5h16M4 12h16M4 19h10",
  payouts: "M7 5h11M7 9h11M7 5c8 0 8 8 0 8h-1l8 7",
  overview: "M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z",
  campaigns: "M4 13V9l12-5v14L4 13zM8 14v5h3",
  creators: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0",
  invoices: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6",
};

/** Sidebar on desktop, bottom tabs on phones: the agency and business demo apps. */
export function RoleShell({ nav, plan, title, sub, children }: { nav: NavItem[]; plan: Plan; title: string; sub: string; children: React.ReactNode }) {
  const { t } = useT();
  const path = usePathname();
  const on = (href: string) => (href === nav[0].href ? path === href : path.startsWith(href));
  return (
    <TrialProvider plan={plan} enforced={false}>
      <div className="lg:pl-64">
        <aside className="fixed top-11 bottom-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-paper px-4 py-6 lg:flex">
          <div className="flex flex-wrap items-center gap-x-2 px-3"><Logo /><TrialPill /></div>
          <div className="mt-5 rounded-2xl bg-ink/5 px-3 py-3">
            <p className="font-display font-extrabold">{title}</p>
            <p className="text-sm text-ink-soft">{sub}</p>
          </div>
          <nav aria-label="Main" className="mt-5 space-y-1">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} aria-current={on(n.href) ? "page" : undefined} className={`flex min-h-11 items-center gap-3 rounded-2xl px-3 font-semibold ${on(n.href) ? "bg-ink text-cream" : "text-ink-soft hover:bg-ink/5"}`}>
                <Icon d={n.icon} />
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto space-y-2 px-1"><LangToggle large /><ThemeToggle labels={t.more.theme} /></div>
        </aside>
        <main className="mx-auto w-full max-w-md px-5 pt-3 pb-32 lg:max-w-6xl lg:px-10 lg:pt-8 lg:pb-12">
          <header className="mb-4 flex items-start justify-between gap-2 lg:hidden">
            <div className="min-w-0">
              <Logo />
              <p className="text-sm text-ink-soft">{title}</p>
              <TrialPill className="min-h-8" />
            </div>
            <LangToggle large />
          </header>
          {children}
        </main>
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
          <ul className="mx-auto grid max-w-md" style={{ gridTemplateColumns: `repeat(${nav.length}, minmax(0, 1fr))` }}>
            {nav.map((n) => (
              <li key={n.href}>
                <Link href={n.href} aria-current={on(n.href) ? "page" : undefined} className={`relative flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${on(n.href) ? "text-ink" : "text-ink-soft"}`}>
                  {on(n.href) && <span className="absolute top-0 h-1 w-8 rounded-full bg-coral" />}
                  <Icon d={n.icon} />
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </TrialProvider>
  );
}
