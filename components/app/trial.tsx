"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { formatPaise } from "@/lib/app/money";
import { PRICES, trialState, type Plan, type TrialState } from "@/lib/app/plans";
import { Sheet, useT, WRITE_FAILED } from "../ui";

type Ctx = { plan: Plan; state: TrialState; enforced: boolean; payUp: (onContinue?: () => void) => void };
const TrialCtx = createContext<Ctx | null>(null);
export const useTrial = () => useContext(TrialCtx);

/** Holds the workspace's plan and the pay-up popup. The popup opens from the pill, before an over-limit
 *  invoice is sent, and when a write fails because the trial is over. */
export function TrialProvider({ plan, enforced, children }: { plan: Plan; enforced: boolean; children: React.ReactNode }) {
  const state = useMemo(() => trialState(plan), [plan]);
  const [open, setOpen] = useState(false);
  const [proceed, setProceed] = useState<(() => void) | undefined>(undefined);

  const payUp = useCallback((onContinue?: () => void) => {
    setProceed(() => onContinue);
    setOpen(true);
  }, []);

  useEffect(() => {
    const onFail = (e: Event) => {
      const err = (e as CustomEvent<string>).detail;
      if (err === "trial_exhausted" || err === "trial_ended" || (state.type === "days" && state.over)) payUp();
    };
    window.addEventListener(WRITE_FAILED, onFail);
    return () => window.removeEventListener(WRITE_FAILED, onFail);
  }, [state, payUp]);

  return (
    <TrialCtx.Provider value={{ plan, state, enforced, payUp }}>
      {children}
      <PayUpSheet
        open={open}
        onClose={() => setOpen(false)}
        onContinue={proceed && !enforced ? () => { setOpen(false); proceed(); } : undefined}
        plan={plan}
        state={state}
      />
    </TrialCtx.Provider>
  );
}

/** Next to the logo: "7 of 10 free invoices left", "12 days left in trial". Hidden when paid. */
export function TrialPill({ className = "" }: { className?: string }) {
  const { t } = useT();
  const ctx = useTrial();
  if (!ctx || ctx.state.type === "paid") return null;
  const s = ctx.state;
  const label = s.type === "invoices" ? (s.over ? t.trial.invoicesOver : t.trial.invoicesLeft(s.left, s.limit)) : s.over ? t.trial.trialEnded : t.trial.daysLeft(s.left);
  const tone = s.over ? "bg-late-soft text-late" : s.left <= 3 ? "bg-accent-soft text-ink" : "bg-ink/5 text-ink-soft";
  return (
    <button type="button" onClick={() => ctx.payUp()} className={`inline-flex min-h-11 items-center ${className}`}>
      <span className={`rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap ${tone}`}>{label}</span>
    </button>
  );
}

/** Read-only banner for an agency whose trial is over. */
export function TrialEndedBanner() {
  const { t } = useT();
  const ctx = useTrial();
  if (!ctx || ctx.state.type !== "days" || !ctx.state.over) return null;
  return (
    <div role="status" className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-late-soft px-4 py-3 text-sm font-semibold text-late">
      {t.trial.readOnly}
      <button type="button" onClick={() => ctx.payUp()} className="min-h-11 rounded-xl bg-late px-4 font-bold text-on-status">{t.trial.upgrade}</button>
    </div>
  );
}

function PayUpSheet({ open, onClose, onContinue, plan, state }: { open: boolean; onClose: () => void; onContinue?: () => void; plan: Plan; state: TrialState }) {
  const { t } = useT();
  const k = t.trial;
  const used = state.type === "invoices" ? state.used : 0;
  const title =
    plan.kind === "creator" ? (state.type === "invoices" && state.over ? k.creatorTitleOver(used) : k.creatorTitle(state.type === "invoices" ? state.left : 0))
    : plan.kind === "agency" ? (state.type === "days" && state.over ? k.agencyTitleOver : k.agencyTitle(state.type === "days" ? state.left : 0))
    : k.businessTitle;

  const payButton = (label: string) => (
    <>
      <button type="button" disabled className="min-h-14 w-full rounded-2xl bg-coral font-bold text-on-primary disabled:opacity-50">{label}</button>
      <p className="mt-2 text-center text-sm text-ink-soft">{k.paySoon}</p>
    </>
  );

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {plan.kind === "creator" && (
        <div className="space-y-4">
          <p className="text-ink-soft">{k.creatorBody}</p>
          {([["starter", k.starter, k.starterSub, PRICES.starter], ["pro", k.pro, k.proSub, PRICES.pro]] as const).map(([key, name, sub, price]) => (
            <div key={key} className="flex items-start justify-between gap-4 rounded-2xl border-2 border-line bg-paper p-4">
              <div><p className="font-display text-lg font-extrabold">{name}</p><p className="text-sm text-ink-soft">{sub}</p></div>
              <p className="text-right font-display text-xl font-extrabold">{formatPaise(price)}<span className="block text-xs font-semibold text-ink-soft">{k.oneTime}</span></p>
            </div>
          ))}
          <p className="rounded-2xl bg-paid-soft p-3 text-sm font-semibold text-paid">{k.freeForever}</p>
          {payButton(k.pay(formatPaise(PRICES.starter)))}
        </div>
      )}
      {plan.kind === "agency" && (
        <div className="space-y-4">
          <p className="text-ink-soft">{k.agencyBody}</p>
          <p className="rounded-2xl border-2 border-line bg-paper p-4 font-display text-lg font-extrabold">{k.agencyPrice(formatPaise(PRICES.agencyBase), formatPaise(PRICES.agencyPerCreator))}</p>
          {payButton(k.payAgency)}
        </div>
      )}
      {plan.kind === "business" && (
        <div className="space-y-4">
          <p className="text-ink-soft">{k.businessBody}</p>
        </div>
      )}
      <div className="mt-4 space-y-2">
        {onContinue && <button type="button" onClick={onContinue} className="min-h-12 w-full rounded-2xl border-2 border-ink font-bold">{k.continueFree}</button>}
        <button type="button" onClick={onClose} className="min-h-12 w-full rounded-2xl font-semibold text-ink-soft">{k.later}</button>
      </div>
    </Sheet>
  );
}
