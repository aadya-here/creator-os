import { redirect } from "next/navigation";
import { Onboarding } from "@/components/app/onboarding";
import { getViewer } from "@/lib/app/session";

export default async function OnboardingPage() {
  const viewer = await getViewer();
  if (!viewer) return null;
  if (viewer.profile.onboarded_at) redirect("/app");
  return <Onboarding />;
}
