import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Terms of use · Kolabo" };

export default function Page() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 [&_h2]:mt-6 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-extrabold [&_p]:mt-2 [&_p]:text-ink-soft">
      <Link href="/" className="inline-flex min-h-11 items-center font-semibold">← Kolabo</Link>
      <h1 className="mt-4 font-display text-3xl font-extrabold">Terms of use</h1>
      <p className="rounded-2xl bg-marigold/25 p-3 text-sm font-semibold text-ink">Draft: needs review by a lawyer before launch.</p>
      <p>By using Kolabo you agree to these simple terms.</p>
        <h2>What Kolabo is</h2>
        <p>A tool to track brand deals, make agreements and invoices, and see what you are owed. Kolabo does not collect or hold money. Payments go straight from the brand to you.</p>
        <h2>Contracts and invoices</h2>
        <p>Agreement templates help you and a brand agree on the basics. They are not legal advice. Check tax details (GST, TDS) with your accountant.</p>
        <h2>Your content</h2>
        <p>What you add is yours. You are responsible for it being accurate and lawful.</p>
    </main>
  );
}
