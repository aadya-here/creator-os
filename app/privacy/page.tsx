import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy policy · Kolabo" };

export default function Page() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 [&_h2]:mt-6 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-extrabold [&_p]:mt-2 [&_p]:text-ink-soft">
      <Link href="/" className="inline-flex min-h-11 items-center font-semibold">← Kolabo</Link>
      <h1 className="mt-4 font-display text-3xl font-extrabold">Privacy policy</h1>
      <p className="rounded-2xl bg-marigold/25 p-3 text-sm font-semibold text-ink">Draft: needs review by a lawyer before launch.</p>
      <p>Kolabo helps creators manage brand deals. This page explains what we keep and why.</p>
        <h2>What we store</h2>
        <p>Your name and sign-in details (Google or phone number), the brands, deals, deliverables, contracts, invoices and payments you add, and your business details such as GSTIN, UPI ID and bank details if you enter them.</p>
        <h2>Who sees it</h2>
        <p>Only you. A brand sees an invoice or agreement only if you send them its link. Your public portfolio, if you switch it on, shows only deals that were invoiced and paid, and hides rates unless you choose to show them.</p>
        <h2>Your control</h2>
        <p>You can download everything as a file, or delete your account and all its data, from Settings. Deleting is permanent.</p>
        <h2>Reminders</h2>
        <p>We send reminders as push notifications and in the app only. We do not send WhatsApp messages on your behalf.</p>
    </main>
  );
}
