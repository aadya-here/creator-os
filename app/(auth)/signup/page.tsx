import { AuthScreen } from "@/components/auth/auth-screen";
import { Providers } from "@/components/landing/providers";
import { safeNext } from "@/lib/auth/phone";

export const metadata = { title: "Kolabo — Create account", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <Providers>
      <AuthScreen variant="signup" next={safeNext(next)} error={error} />
    </Providers>
  );
}
