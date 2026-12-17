"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { appCopy } from "@/lib/app/copy";
import { authCopy } from "../auth/copy";
import { PhoneEmailButton } from "../auth/phone-email-button";
import { LangToggle } from "../landing/nav";
import { ThemeToggle } from "../theme-toggle";
import { useLang } from "../landing/providers";
import { installStore } from "./pwa";

export function More({ name, phone }: { name: string; phone: string | null }) {
  const { lang } = useLang();
  const t = appCopy[lang];
  const a = authCopy[lang].app;
  const router = useRouter();
  const canInstall = useSyncExternalStore(installStore.subscribe, installStore.canInstall, () => false);

  return (
    <>
      <h1 className="font-display text-3xl font-extrabold">{t.more.title}</h1>
      {name && <p className="mt-1 text-ink-soft">{name}</p>}

      {phone ? (
        <p className="mt-6 flex items-center gap-2 rounded-2xl bg-mint/15 px-4 py-3 font-semibold">
          ✓ {a.linked} · +91 {phone.slice(0, 5)} {phone.slice(5)}
        </p>
      ) : (
        <section className="mt-6 rounded-[1.75rem] border border-line bg-paper p-5">
          <h2 className="font-display text-xl font-bold">{a.linkTitle}</h2>
          <p className="mt-1 mb-4 text-sm text-ink-soft">{a.linkBody}</p>
          <PhoneEmailButton purpose="link" onVerified={() => router.refresh()} />
        </section>
      )}

      <nav aria-label={t.more.title} className="mt-4 divide-y divide-line rounded-2xl border border-line bg-paper">
        {([["/app/archive", t.nav.archive], ["/app/notifications", t.nav.notifications], ["/app/settings", t.nav.settings], ["/privacy", t.more.privacy], ["/terms", t.more.terms]] as const).map(([href, label]) => (
          <Link key={href} href={href} className="flex min-h-12 items-center justify-between px-4 font-semibold">{label}<span aria-hidden className="text-ink-soft">›</span></Link>
        ))}
      </nav>

      <div className="mt-4 flex items-center justify-between rounded-2xl border border-line bg-paper px-4 py-3">
        <span className="font-semibold">{t.more.language}</span>
        <LangToggle large />
      </div>

      <div className="mt-4 flex items-center justify-between rounded-2xl border border-line bg-paper px-4 py-3">
        <span className="font-semibold">{t.more.theme.title}</span>
        <ThemeToggle labels={t.more.theme} />
      </div>

      {canInstall && (
        <button onClick={() => void installStore.install()} className="mt-4 min-h-12 w-full rounded-2xl bg-ink font-semibold text-cream">
          {t.more.install}
        </button>
      )}

      <form action="/auth/signout" method="post" className="mt-10">
        <button className="min-h-12 w-full rounded-2xl border border-line font-semibold">{a.signout}</button>
      </form>
    </>
  );
}
