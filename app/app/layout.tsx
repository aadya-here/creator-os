import type { Metadata, Viewport } from "next";
import { BusinessHome } from "@/components/app/business";
import { AppShell, SetupPending } from "@/components/app/shell";
import { Providers } from "@/components/landing/providers";
import { paywallEnforced } from "@/lib/app/plans";
import { getAccount } from "@/lib/app/session";

export const metadata: Metadata = { title: "Kolabo", robots: { index: false } };
// cover: lets the bottom tabs sit above the phone's home indicator
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f6f3ea" }, { media: "(prefers-color-scheme: dark)", color: "#080e20" }], width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const account = await getAccount();
  const locale = account?.profile.preferred_locale ?? "en";
  const onboarded = !!account?.profile.onboarded_at;

  let body: React.ReactNode = <SetupPending />;
  if (account && (!account.plan || !onboarded)) {
    // picking a role / onboarding: no tabs or sidebar
    body = <main className="mx-auto w-full max-w-md px-5 pt-8 pb-10">{children}</main>;
  } else if (account?.plan) {
    const unread = (await account.supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null)).count ?? 0;
    body = account.plan.kind === "business"
      ? <BusinessHome plan={account.plan} />
      : <AppShell savedLocale={locale} unread={unread} plan={account.plan} enforced={paywallEnforced()}>{children}</AppShell>;
  }
  return (
    <Providers defaultLang={locale} preferDefault={onboarded}>
      {body}
    </Providers>
  );
}
