/** Roles, trials and prices in one place (docs/remaining-work.md §5). Shared by server and client. */

export type Kind = "creator" | "agency" | "business";
export const KINDS: Kind[] = ["creator", "agency", "business"];

export type Plan = {
  kind: Kind;
  paid: boolean;
  trialEndsAt: string | null; // agency and business
  invoicesUsed: number | null; // creator
  invoiceLimit: number;
};

export const INVOICE_LIMIT = 10;
export const TRIAL_DAYS = 15;
/** Show the "free invoices left" counter from this many used (PRD screen: "Invoice 7 of 10 free"). */
export const COUNTER_FROM = 6;

/** Prices in paise. Business has no price yet (D12): its popup says "Talk to us". */
export const PRICES = {
  starter: 49_900,
  pro: 99_900,
  agencyBase: 2_00_000,
  agencyPerCreator: 29_900,
} as const;

/** Off until payments ship: the pay-up popup then offers "Continue for now". */
export const paywallEnforced = () => process.env.PAYWALL_ENFORCED === "true";

export type TrialState =
  | { type: "paid" }
  | { type: "invoices"; used: number; left: number; limit: number; over: boolean }
  | { type: "days"; left: number; over: boolean };

export function trialState(plan: Plan, now = Date.now()): TrialState {
  if (plan.paid) return { type: "paid" };
  if (plan.kind === "creator") {
    const used = plan.invoicesUsed ?? 0;
    return { type: "invoices", used, limit: plan.invoiceLimit, left: Math.max(0, plan.invoiceLimit - used), over: used >= plan.invoiceLimit };
  }
  const ms = plan.trialEndsAt ? new Date(plan.trialEndsAt).getTime() - now : 0;
  const left = Math.max(0, Math.ceil(ms / 86_400_000));
  return { type: "days", left, over: ms <= 0 };
}
