import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContractView } from "@/components/share/contract-view";
import { ViewBeacon } from "@/components/share/view-beacon";
import type { Clauses } from "@/lib/app/contract";
import { contractDoc, isToken } from "@/lib/app/data";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Collaboration agreement", robots: { index: false, follow: false } };

export default async function ContractPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isToken(token)) notFound();
  const doc = await contractDoc(createAdminClient(), { token });
  if (!doc || doc.contract.status === "draft") notFound();

  return (
    <div data-theme="light" className="min-h-dvh bg-cream text-ink">
      <ViewBeacon kind="contract" token={token} />
      <main className="mx-auto max-w-2xl px-4 py-6 pb-16">
        <p className="mb-4 text-ink-soft">Agreement from <span className="font-bold text-ink">{doc.creator}</span></p>
        <ContractView c={doc.contract.clauses as Clauses} creator={doc.creator} />
        <div className="mt-4 text-sm font-semibold"><a href={`/api/pdf/contract/${token}`} className="inline-flex min-h-11 items-center underline">Download PDF</a></div>
        <p className="mt-10 text-center text-sm text-ink-soft">Sent with <Link href="/" className="font-bold underline">Kolabo</Link>. Manage your creator deals</p>
      </main>
    </div>
  );
}
