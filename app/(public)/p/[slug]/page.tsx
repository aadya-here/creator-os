import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { financialYear } from "@/lib/app/dates";
import { formatPaise } from "@/lib/app/money";
import { createAdminClient } from "@/lib/supabase/admin";

type Params = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(slug)) return null;
  const admin = createAdminClient();
  const { data: s } = await admin.from("portfolio_settings").select("workspace_id, show_brand_names, show_rates, show_post_links").eq("slug", slug).eq("is_public", true).maybeSingle();
  if (!s) return null;
  const { data: ws } = await admin.from("workspaces").select("id, created_by, legal_name").eq("id", s.workspace_id).single();
  const { data: prof } = ws?.created_by ? await admin.from("profiles").select("display_name").eq("user_id", ws.created_by).maybeSingle() : { data: null };
  // only deals that were actually paid through Kolabo count; that is what the "verified" mark means
  const { data: deals } = await admin.from("deals").select("id, title, value_paise, archived_at, brands(name)").eq("owner_workspace_id", s.workspace_id).eq("status", "archived").order("archived_at", { ascending: false });
  const ids = (deals ?? []).map((d) => d.id);
  const { data: invs } = ids.length ? await admin.from("invoices").select("deal_id").in("deal_id", ids).eq("status", "paid") : { data: [] };
  const paid = new Set((invs ?? []).map((i) => i.deal_id));
  const verified = (deals ?? []).filter((d) => paid.has(d.id));
  // post links only when the creator chose to show them, and only http(s) links
  const { data: posts } = s.show_post_links && verified.length
    ? await admin.from("deliverables").select("deal_id, post_url").in("deal_id", verified.map((d) => d.id)).not("post_url", "is", null)
    : { data: [] };
  const links = new Map<string, string[]>();
  for (const x of posts ?? []) if (x.post_url && /^https?:\/\//i.test(x.post_url)) links.set(x.deal_id, [...(links.get(x.deal_id) ?? []), x.post_url]);
  return { name: ws?.legal_name || prof?.display_name || slug, s, deals: verified, links };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const p = await load((await params).slug);
  return p ? { title: `${p.name} · Brand collaborations`, description: `${p.deals.length} verified brand collaborations on Kolabo` } : { title: "Not found", robots: { index: false } };
}

export default async function PortfolioPage({ params }: Params) {
  const p = await load((await params).slug);
  if (!p) notFound();
  const brands = new Set(p.deals.map((d) => (d.brands as unknown as { name: string } | null)?.name));
  return (
    <div data-theme="light" className="min-h-dvh bg-cream text-ink">
      <main className="mx-auto max-w-2xl px-5 py-10">
        <h1 className="font-display text-4xl font-extrabold">{p.name}</h1>
        <p className="mt-2 text-ink-soft">{p.deals.length} brand collaborations · {brands.size} brands</p>
        <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-mint/15 px-3 py-1.5 text-sm font-semibold">✓ Verified via Kolabo: each deal below was invoiced and paid.</p>
        <ul className="mt-8 space-y-3">
          {p.deals.map((d) => (
            <li key={d.id} className="flex items-baseline justify-between gap-4 rounded-3xl border border-line bg-paper p-4">
              <span className="min-w-0">
                <span className="block truncate font-display text-lg font-bold">{p.s.show_brand_names ? (d.brands as unknown as { name: string } | null)?.name : "A brand collaboration"}</span>
                <span className="text-sm text-ink-soft">{d.title ? `${d.title} · ` : ""}FY {financialYear(d.archived_at?.slice(0, 10) ?? "2026-04-01")}</span>
                {(p.links.get(d.id) ?? []).map((url, i) => (
                  <a key={url} href={url} target="_blank" rel="noopener noreferrer nofollow" className="mr-3 inline-flex min-h-11 items-center text-sm font-bold underline">View post{(p.links.get(d.id) ?? []).length > 1 ? ` ${i + 1}` : ""} ↗</a>
                ))}
              </span>
              {p.s.show_rates && <span className="font-display font-extrabold">{formatPaise(Number(d.value_paise))}</span>}
            </li>
          ))}
        </ul>
        <p className="mt-12 text-center text-sm text-ink-soft">Made with <Link href="/" className="font-bold underline">Kolabo</Link></p>
      </main>
    </div>
  );
}
