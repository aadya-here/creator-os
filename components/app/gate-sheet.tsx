"use client";

import { m } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { type GateInput } from "@/app/app/_actions/deals";

import { formatPaise, groupDigits } from "@/lib/app/money";
import { todayIST } from "@/lib/app/dates";
import type { GateKind } from "@/lib/app/stages";
import { btnDark, btnLight, btnPrimary, input, Notice, Sheet, useRun, useT } from "../ui";
import { useActions } from "./actions";

export type Gate = { dealId: string; deliverableId?: string; kind: GateKind; stageLabel: string; brand?: string };
const TYPES = ["reel", "story", "post", "video", "short", "other"] as const;

/** The one question asked when a deal moves on. "Skip for now" is always there, except for payment. */
export function GateSheet({ gate, onClose }: { gate: Gate | null; onClose: (moved: boolean) => void }) {
  const { t } = useT();
  return (
    <Sheet open={!!gate} onClose={() => onClose(false)} title={gate ? t.gates[gate.kind].title : ""}>
      {gate && (gate.kind === "payment" ? <PaymentPanel gate={gate} onDone={onClose} /> : <AskPanel key={`${gate.dealId}${gate.deliverableId}${gate.kind}`} gate={gate} onDone={onClose} />)}
    </Sheet>
  );
}

function AskPanel({ gate, onDone }: { gate: Gate; onDone: (moved: boolean) => void }) {
  const { moveDeal, moveDeliverable } = useActions();
  const { t } = useT();
  const { run, pending, error } = useRun();
  const g = t.gates[gate.kind] as Record<string, string>;
  const [text, setText] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>({ reel: 1 });

  const send = (inp?: GateInput) =>
    run(() => (gate.deliverableId ? moveDeliverable(gate.deliverableId, inp ?? {}) : moveDeal(gate.dealId, inp ?? {})), () => onDone(true));
  const submit = () => {
    if (gate.kind === "deliverables") return send({ types: TYPES.flatMap((k) => Array(counts[k] ?? 0).fill(k)) });
    if (gate.kind === "script") return send({ script: text });
    return send({ url: text });
  };

  return (
    <div>
      <p className="mb-4 text-ink-soft">{g.body} <span className="font-semibold text-ink">→ {gate.stageLabel}</span></p>

      {gate.kind === "deliverables" && (
        <div className="space-y-2">
          {TYPES.map((k) => (
            <div key={k} className="flex min-h-12 items-center justify-between rounded-2xl border border-line bg-paper px-4">
              <span className="font-semibold">{t.deliverableTypes[k]}</span>
              <span className="flex items-center gap-3">
                <button type="button" aria-label={`− ${t.deliverableTypes[k]}`} onClick={() => setCounts({ ...counts, [k]: Math.max(0, (counts[k] ?? 0) - 1) })} className="grid size-11 place-items-center rounded-full bg-ink/5 text-xl">−</button>
                <span className="w-5 text-center font-bold">{counts[k] ?? 0}</span>
                <button type="button" aria-label={`+ ${t.deliverableTypes[k]}`} onClick={() => setCounts({ ...counts, [k]: Math.min(10, (counts[k] ?? 0) + 1) })} className="grid size-11 place-items-center rounded-full bg-ink/5 text-xl">+</button>
              </span>
            </div>
          ))}
        </div>
      )}

      {gate.kind === "contract" && (
        <div className="space-y-3">
          <Link href={`/app/deals/${gate.dealId}/contract`} className={`${btnPrimary} w-full`}>{g.make}</Link>
          <button disabled={pending} onClick={() => send({ contract: "sent" })} className={`${btnLight} w-full`}>{g.already}</button>
        </div>
      )}

      {gate.kind === "script" && <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={g.placeholder} className={`${input} py-3 font-normal`} />}
      {["raw", "draft", "post"].includes(gate.kind) && <input type="url" inputMode="url" value={text} onChange={(e) => setText(e.target.value)} placeholder="https://" className={input} />}

      <Notice>{error}</Notice>
      <div className="mt-5 space-y-2">
        {gate.kind !== "contract" && (
          <button disabled={pending} onClick={submit} className={`${btnPrimary} w-full`}>{pending ? t.common.saving : g.save}</button>
        )}
        {gate.kind === "post" && (
          <Link href={`/app/deals/${gate.dealId}/invoice`} className={`${btnDark} w-full`}>{g.invoice}</Link>
        )}
        <button disabled={pending} onClick={() => send({ skip: true })} className="min-h-11 w-full text-sm font-semibold text-ink-soft">{t.common.skip}</button>
      </div>
    </div>
  );
}

function PaymentPanel({ gate, onDone }: { gate: Gate; onDone: (moved: boolean) => void }) {
  const { payableInvoices, recordPayment } = useActions();
  const { t } = useT();
  const { run, pending, error } = useRun();
  const [invoices, setInvoices] = useState<{ id: string; number: string; remainingPaise: number }[] | null>(null);
  const [pick, setPick] = useState(0);
  const [amount, setAmount] = useState<string | null>(null);
  const [date, setDate] = useState(todayIST());
  const [method, setMethod] = useState("upi");
  const [done, setDone] = useState<boolean | null>(null);
  const [sooner, setSooner] = useState<number | null>(null);
  const g = t.gates.payment;

  useEffect(() => {
    let live = true;
    payableInvoices(gate.dealId).then((r) => live && setInvoices(r.ok ? r.invoices : []));
    return () => { live = false; };
  }, [gate.dealId, payableInvoices]);

  if (done !== null)
    return (
      <m.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="py-6 text-center">
        <p className="text-6xl" aria-hidden>🎉</p>
        <p className="mt-3 font-display text-3xl font-extrabold">{done ? g.paidFull : g.paidPart}</p>
        {done && sooner !== null && gate.brand && <p className="mt-2 font-semibold text-paid">⚡ {g.faster(sooner, gate.brand)}</p>}
        <button onClick={() => onDone(true)} className={`${btnDark} mt-6 w-full`}>{t.common.done}</button>
      </m.div>
    );
  if (!invoices) return <p className="py-8 text-center text-ink-soft">{t.common.loading}</p>;
  if (!invoices.length)
    return (
      <div>
        <p className="mb-4 text-ink-soft">{g.noInvoice}</p>
        <Link href={`/app/deals/${gate.dealId}/invoice`} className={`${btnPrimary} w-full`}>{g.makeInvoice}</Link>
      </div>
    );

  const inv = invoices[pick];
  const value = amount ?? groupDigits(String(Math.round(inv.remainingPaise / 100)));
  return (
    <div>
      {invoices.length > 1 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {invoices.map((i, k) => (
            <button key={i.id} onClick={() => { setPick(k); setAmount(null); }} className={`min-h-11 rounded-full px-4 text-sm font-semibold ${k === pick ? "bg-ink text-cream" : "bg-ink/5"}`}>{i.number}</button>
          ))}
        </div>
      )}
      <p className="mb-4 text-ink-soft">{g.owed(formatPaise(inv.remainingPaise), inv.number)}</p>
      <label className="mb-1.5 block text-sm font-bold" htmlFor="pay-amt">{g.amount}</label>
      <div className="relative">
        <span aria-hidden className="absolute top-1/2 left-4 -translate-y-1/2 font-bold text-ink-soft">₹</span>
        <input id="pay-amt" inputMode="numeric" value={value} onChange={(e) => setAmount(groupDigits(e.target.value))} className={`${input} pl-9`} />
      </div>
      <label className="mt-4 mb-1.5 block text-sm font-bold" htmlFor="pay-date">{g.date}</label>
      <input id="pay-date" type="date" value={date} max={todayIST()} onChange={(e) => setDate(e.target.value)} className={input} />
      <div className="mt-4 flex gap-2" role="radiogroup" aria-label={g.method}>
        {(["upi", "bank", "other"] as const).map((k) => (
          <button key={k} role="radio" aria-checked={method === k} onClick={() => setMethod(k)} className={`min-h-11 flex-1 rounded-full text-sm font-semibold ${method === k ? "bg-ink text-cream" : "bg-ink/5"}`}>{t.methods[k]}</button>
        ))}
      </div>
      <Notice>{error}</Notice>
      <button disabled={pending} onClick={() => run(() => recordPayment(inv.id, { amount: value, date, method }), (r) => { const x = r as { paid?: boolean; fasterBy?: number | null }; setSooner(x.fasterBy ?? null); setDone(x.paid ?? false); })} className={`${btnPrimary} mt-5 w-full`}>
        {pending ? t.common.saving : g.save}
      </button>
    </div>
  );
}
