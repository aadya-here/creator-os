import type { Metadata, Viewport } from "next";
import { AppShell, SetupPending } from "@/components/app/shell";
import { Providers } from "@/components/landing/providers";
import { getViewer } from "@/lib/app/session";

export const metadata: Metadata = { title: "Kolabo", robots: { index: false } };
// cover: lets the bottom tabs sit above the phone's home indicator
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f6f3ea" }, { media: "(prefers-color-scheme: dark)", color: "#080e20" }], width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  const locale = viewer?.profile.preferred_locale ?? "en";
  const unread = viewer ? ((await viewer.supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null)).count ?? 0) : 0;
  return (
    <Providers defaultLang={locale} preferDefault={!!viewer?.profile.onboarded_at}>
      {viewer ? <AppShell savedLocale={locale} unread={unread}>{children}</AppShell> : <SetupPending />}
    </Providers>
  );
}
