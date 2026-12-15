import { redirect } from "next/navigation";
import { AppHome } from "@/components/auth/app-home";
import { Providers } from "@/components/landing/providers";
import { ensureProfile } from "@/lib/auth/phone";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Kolabo", robots: { index: false } };

/** Placeholder signed-in home until the pipeline (M1) exists. */
export default async function AppPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login?next=/app");

  await ensureProfile(createAdminClient(), data.user);
  const { data: profile } = await supabase.from("profiles").select("display_name, phone").eq("user_id", data.user.id).maybeSingle();

  return (
    <Providers>
      <AppHome name={profile?.display_name?.split(" ")[0] ?? ""} phone={profile?.phone ?? null} />
    </Providers>
  );
}
