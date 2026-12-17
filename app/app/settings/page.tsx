import { Settings, type SettingsData } from "@/components/app/settings";
import { loadStages } from "@/lib/app/data";
import { getViewer } from "@/lib/app/session";

export default async function SettingsPage() {
  const viewer = await getViewer();
  if (!viewer) return null;
  const { supabase, workspaceId } = viewer;
  const [{ data: ws }, { data: port }, { data: prefs }, stages] = await Promise.all([
    supabase.from("workspaces").select("legal_name, address, gstin, pan_last4, upi_id, bank_name, bank_account, bank_ifsc, logo_url").eq("id", workspaceId).single(),
    supabase.from("portfolio_settings").select("is_public, slug, show_brand_names, show_rates, show_post_links").eq("workspace_id", workspaceId).maybeSingle(),
    supabase.from("usage_counters").select("key, count").eq("workspace_id", workspaceId).like("key", "pref_%"),
    loadStages(supabase, workspaceId),
  ]);
  const on = (n: string) => (prefs ?? []).find((p) => p.key === `pref_${n}`)?.count !== 0;
  const data: SettingsData = {
    business: { legal_name: ws?.legal_name ?? viewer.profile.display_name ?? "", address: ws?.address ?? "", gstin: ws?.gstin ?? "", pan_last4: ws?.pan_last4 ?? "", upi_id: ws?.upi_id ?? "", bank_name: ws?.bank_name ?? "", bank_account: ws?.bank_account ?? "", bank_ifsc: ws?.bank_ifsc ?? "" },
    logo: ws?.logo_url ?? null,
    stages,
    prefs: { digest: on("digest"), deadline: on("deadline"), overdue: on("overdue") },
    portfolio: { is_public: port?.is_public ?? false, slug: port?.slug ?? "", show_brand_names: port?.show_brand_names ?? true, show_rates: port?.show_rates ?? false, show_post_links: port?.show_post_links ?? true },
    vapid: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null,
  };
  return <Settings d={data} />;
}
