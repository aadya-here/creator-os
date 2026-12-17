"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { realActions, type Actions, ActionsProvider } from "../app/actions";
import { Sheet, useT } from "../ui";

export type DemoRole = "creator" | "agency" | "business";

const AskContext = createContext<() => void>(() => {});
/** For demo-only buttons: opens the "sign up to use this" sheet. */
export const useDemoAsk = () => useContext(AskContext);

/** Turns an /app link into its demo page, or null if the demo has no such page. */
export function demoPath(href: string, base: string, routes: RegExp[]): string | null {
  if (href !== "/app" && !href.startsWith("/app/") && !href.startsWith("/app?")) return null;
  const rest = href.slice(4).split("?")[0] || "/";
  return routes.some((r) => r.test(rest)) ? `${base}${rest === "/" ? "" : rest}` : "";
}

/**
 * Wraps a demo: every server action asks the visitor to sign up instead of writing, links to /app pages go to
 * their demo copies (or the same sign-up ask), and forms never submit. Reads can be given real fixture answers.
 */
export function DemoFrame({ role, base, routes, reads = {}, children }: {
  role: DemoRole; base: string; routes: RegExp[]; reads?: Partial<Actions>; children: React.ReactNode;
}) {
  const { t } = useT();
  const router = useRouter();
  const [gate, setGate] = useState(false);
  const ask = useCallback(() => setGate(true), []);

  const actions = useMemo(() => {
    const stubs = Object.fromEntries(
      Object.keys(realActions).map((name) => [name, async () => { ask(); return { ok: false, error: "demo" }; }]),
    ) as unknown as Actions;
    return { ...stubs, ...reads };
  }, [ask, reads]);

  const onClick = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest("a");
    const href = a?.getAttribute("href");
    if (!a || !href) return;
    // downloads (tax summary, exports) are built from your own account
    if (href.startsWith("/api/")) {
      e.preventDefault();
      e.stopPropagation();
      return ask();
    }
    if (a.target === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const to = demoPath(href, base, routes);
    if (to === null) return; // not an app link
    e.preventDefault();
    e.stopPropagation();
    if (to) router.push(to);
    else ask();
  };
  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    ask();
  };

  const signup = `/signup?next=${encodeURIComponent(`/app/onboarding?role=${role}`)}`;
  return (
    <ActionsProvider value={actions}>
      <AskContext.Provider value={ask}>
      <div onClickCapture={onClick} onSubmitCapture={onSubmit}>
        <div className="sticky top-0 z-40 flex min-h-11 items-center justify-center gap-3 bg-accent px-4 py-1.5 text-center text-sm font-semibold text-on-accent">
          <span>{t.demo.banner}</span>
          <Link href={signup} className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-on-accent px-4 font-bold whitespace-nowrap text-accent">{t.demo.signUp}</Link>
        </div>
        {children}
      </div>
      <Sheet open={gate} onClose={() => setGate(false)} title={t.demo.gateTitle}>
        <p className="text-ink-soft">{t.demo.gateBody}</p>
        <Link href={signup} className="mt-5 flex min-h-14 w-full items-center justify-center rounded-2xl bg-coral font-bold text-on-primary">{t.demo.signUp}</Link>
        <button type="button" onClick={() => setGate(false)} className="mt-2 min-h-12 w-full rounded-2xl font-semibold text-ink-soft">{t.demo.keepLooking}</button>
      </Sheet>
      </AskContext.Provider>
    </ActionsProvider>
  );
}
