import { redirect } from "next/navigation";
import { Onboarding } from "@/components/app/onboarding";
import { KINDS, type Kind } from "@/lib/app/plans";
import { getAccount } from "@/lib/app/session";

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const account = await getAccount();
  if (!account) return null;
  if (account.plan && account.profile.onboarded_at) redirect("/app");
  const role = (await searchParams).role;
  const suggested = KINDS.includes(role as Kind) ? (role as Kind) : null; // from /demo/[role]
  return <Onboarding kind={account.plan?.kind ?? null} suggested={suggested} />;
}
