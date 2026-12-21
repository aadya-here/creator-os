"use client";

import type { Actions } from "../app/actions";
import { AppShell } from "../app/shell";
import { Providers } from "../landing/providers";
import { payable, plan } from "@/lib/demo/creator";
import { DemoAssistant } from "./assistant";
import { DemoFrame } from "./demo-frame";

export const CREATOR_BASE = "/demo/creator";
const ROUTES = [
  /^\/$/, /^\/deals\/new$/, /^\/deals\/[^/]+$/, /^\/deals\/[^/]+\/(contract|invoice)$/,
  /^\/(calendar|income|brands|archive|notifications|more)$/, /^\/brands\/[^/]+$/,
];
// reads answer from the sample data; writes ask the visitor to sign up
const READS: Partial<Actions> = {
  payableInvoices: async (dealId: string) => ({ ok: true as const, invoices: payable(dealId) }),
};

export function CreatorDemo({ unread, children }: { unread: number; children: React.ReactNode }) {
  return (
    <Providers defaultLang="en">
      <DemoFrame role="creator" base={CREATOR_BASE} routes={ROUTES} reads={READS}>
        <AppShell savedLocale="en" unread={unread} plan={plan} enforced={false} demo base={CREATOR_BASE}>
          {children}
        </AppShell>
      </DemoFrame>
      <DemoAssistant />
    </Providers>
  );
}
