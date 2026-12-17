"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteDraftInvoice, issueInvoice, saveInvoiceDraft } from "@/app/app/_actions/docs";
import { useTrial } from "./trial";
import { saveUpi } from "@/app/app/_actions/settings";
import { GST_RATE, TDS_RATES, totals, UPI_ID, type LineItem } from "@/lib/app/invoice";
import type { InvoiceData } from "@/lib/app/invoice-data";
import { formatPaise, groupDigits, rupeesToPaise } from "@/lib/app/money";
import { shareDoc } from "@/lib/app/share-client";
import { PhoneEmailButton } from "../auth/phone-email-button";
import { InvoiceView } from "../share/invoice-view";
import { btnLight, btnPrimary, card, Field, input, Notice, useRun, useT } from "../ui";

type Line = { description: string; amount: string };
type Base = { creator: string; ws: { address: string | null; gstin: string | null; upi_id: string | null }; brand: { name: string; billing_address: string | null; gstin: string | null } };

export function InvoiceBuilder(p: {
  dealId: string; brandPhone: string | null; brandMissingAddress: boolean; dealTotalPaise: number; deliverables: { type: string; title: string }[];
  today: string; dueDefault: string; business: { legal_name: string; address: string; gstin: string; upi_id: string }; hasPhone: boolean;
  existing: { id: string; token: string; data: InvoiceData } | null; previewBase: Base;
}) {
  const { t } = useT();
  const router = useRouter();
  const { run, pending, error } = useRun();
  const k = t.invoice;
  const ex = p.existing;
  const locked = !!ex && ex.data.status !== "draft";

  const initialLines: Line[] = ex?.data.lines.length
    ? ex.data.lines.map((l) => ({ description: l.description, amount: groupDigits(String(l.amount_paise / 100)) }))
    : [{ description: p.deliverables.length ? k.lineDefault(p.deliverables.map((d) => d.title || t.deliverableTypes[d.type as keyof typeof t.deliverableTypes]).join(", ")) : k.lineDefaultPlain, amount: groupDigits(String(Math.round(p.dealTotalPaise / 100))) }];
  const [lines, setLines] = useState(initialLines);
  const [gstOn, setGstOn] = useState(ex ? ex.data.gstOn : !!p.business.gstin);
  const [tds, setTds] = useState<number>(ex ? Math.round((ex.data.tds / Math.max(1, ex.data.subtotal)) * 100) : 0);
  const [date, setDate] = useState(ex?.data.date ?? p.today);
  const [due, setDue] = useState(ex?.data.due_date ?? p.dueDefault);
  const [id, setId] = useState(ex?.id);
  const [upi, setUpi] = useState(p.business.upi_id);
  const [upiErr, setUpiErr] = useState<string | null>(null);
  const [phoneOk, setPhoneOk] = useState(p.hasPhone);

  const parsed: LineItem[] = lines.map((l) => ({ description: l.description, amount_paise: rupeesToPaise(l.amount) ?? 0 }));
  const sum = totals(parsed.filter((l) => l.description.trim() && l.amount_paise > 0), gstOn, tds);
  const setLine = (i: number, patch: Partial<Line>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const input_ = { id, date, dueDate: due, lines: parsed, gstOn, tdsPct: tds };
  const save = () => run(() => saveInvoiceDraft(p.dealId, input_), (r) => { setId((r as { id: string }).id); router.refresh(); });

  const trial = useTrial();
  const send = () => {
    if (!UPI_ID.test(upi)) return setUpiErr(k.upiNeeded);
    if (!phoneOk) return;
    setUpiErr(null);
    // Over the free limit: show the pay-up popup first; "Continue for now" sends anyway while payments aren't live.
    if (trial?.state.type === "invoices" && trial.state.over) return trial.payUp(issue);
    issue();
  };
  const issue = () =>
    run(async () => {
      if (upi !== p.business.upi_id) {
        const b = await saveUpi(upi);
        if (!b.ok) return b;
      }
      const s = await saveInvoiceDraft(p.dealId, input_);
      if (!s.ok) return s;
      const r = await issueInvoice(s.id);
      if (!r.ok) return r;
      await shareDoc({ title: r.number.replaceAll("/", "-"), text: k.shareText(p.previewBase.creator, formatPaise(sum.total - sum.tds)), url: `${location.origin}/i/${r.token}`, pdfUrl: `/api/pdf/invoice/${r.token}`, phone: p.brandPhone });
      return r;
    }, () => router.replace(`/app/deals/${p.dealId}`));

  const preview: InvoiceData = {
    number: ex?.data.number ?? null, status: "draft", date, due_date: due || null, lines: parsed.filter((l) => l.description.trim() && l.amount_paise > 0),
    subtotal: sum.subtotal, gst: sum.gst, tds: sum.tds, total: sum.total, payable: sum.total - sum.tds, paid: 0, creator: p.previewBase.creator, gstOn,
    ws: { ...p.previewBase.ws, pan_last4: null, bank_name: null, bank_account: null, bank_ifsc: null, logo_url: null, upi_id: upi || null }, brand: p.previewBase.brand,
  };

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,26rem)_1fr] lg:gap-8">
      <div className="space-y-5">
        <Link href={`/app/deals/${p.dealId}`} className="inline-flex min-h-11 items-center font-semibold text-ink-soft">← {t.common.back}</Link>
        <h1 className="font-display text-3xl font-extrabold">{k.title}</h1>
        {trial?.state.type === "invoices" && !ex?.data.number && (
          <p className="-mt-3 text-sm font-semibold text-ink-soft">{t.trial.invoiceOf(Math.min(trial.state.used + 1, trial.state.limit + 1), trial.state.limit)}</p>
        )}

        {locked ? (
          <section className={card}>
            <p className="font-semibold">{ex!.data.number} · {k.status[ex!.data.status as keyof typeof k.status]}</p>
            <button onClick={() => shareDoc({ title: (ex!.data.number ?? "invoice").replaceAll("/", "-"), text: k.shareText(p.previewBase.creator, formatPaise(ex!.data.payable)), url: `${location.origin}/i/${ex!.token}`, pdfUrl: `/api/pdf/invoice/${ex!.token}`, phone: p.brandPhone })} className={`${btnPrimary} mt-4 w-full`}>{k.shareAgain}</button>
            <a href={`/api/pdf/invoice/${ex!.token}`} target="_blank" rel="noopener" className={`${btnLight} mt-2 w-full`}>PDF</a>
          </section>
        ) : (
          <>
            <section className={`${card} space-y-4`}>
              {lines.map((l, i) => (
                <div key={i} className="space-y-2">
                  <Field label={`${k.item} ${i + 1}`} value={l.description} onCommit={(v) => setLine(i, { description: v })} />
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <span aria-hidden className="absolute top-1/2 left-4 -translate-y-1/2 font-bold text-ink-soft">₹</span>
                      <input aria-label={k.amount} inputMode="numeric" value={l.amount} onChange={(e) => setLine(i, { amount: groupDigits(e.target.value) })} className={`${input} pl-9`} />
                    </div>
                    {lines.length > 1 && <button onClick={() => setLines(lines.filter((_, j) => j !== i))} aria-label={t.common.remove} className="min-h-12 min-w-12 rounded-2xl bg-ink/5 text-xl">×</button>}
                  </div>
                </div>
              ))}
              <button onClick={() => setLines([...lines, { description: "", amount: "" }])} className="min-h-11 text-sm font-bold underline">+ {k.addLine}</button>
            </section>

            <section className={`${card} space-y-4`}>
              <label className="flex min-h-11 items-center justify-between gap-3 font-semibold">
                {k.gst(GST_RATE)}
                <input type="checkbox" checked={gstOn} onChange={(e) => setGstOn(e.target.checked)} className="size-6 accent-coral" />
              </label>
              {gstOn && !p.business.gstin && <p className="text-sm text-ink-soft">{k.gstinMissing} <Link href="/app/settings" className="font-bold underline">{t.nav.settings}</Link></p>}
              <div>
                <p className="mb-1.5 text-sm font-bold">{k.tds}</p>
                <div role="radiogroup" aria-label={k.tds} className="flex flex-wrap gap-2">
                  {TDS_RATES.map((r) => <button key={r} role="radio" aria-checked={tds === r} onClick={() => setTds(r)} className={`min-h-11 rounded-full px-4 text-sm font-semibold ${tds === r ? "bg-ink text-cream" : "bg-ink/5"}`}>{r === 0 ? k.noTds : `${r}%`}</button>)}
                </div>
                <p className="mt-1 text-xs text-ink-soft">{k.tdsHint}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label={k.date} type="date" value={date} onCommit={setDate} />
                <Field label={k.due} type="date" value={due} onCommit={setDue} />
              </div>
              {p.brandMissingAddress && gstOn && <p className="text-sm text-ink-soft">{k.brandAddressHint}</p>}
            </section>

            <section className={`${card} space-y-4`}>
              <Field label={k.upi} value={upi} onCommit={(v) => { setUpi(v.trim()); setUpiErr(null); }} placeholder="name@upi" hint={upiErr ?? k.upiHint} />
              {!phoneOk && (
                <div>
                  <p className="mb-2 text-sm font-semibold">{k.phoneNeeded}</p>
                  <PhoneEmailButton purpose="link" onVerified={() => { setPhoneOk(true); router.refresh(); }} />
                </div>
              )}
            </section>

            <section data-theme="light" className="rounded-3xl bg-ink p-5 text-cream">
              <p className="flex justify-between"><span>{k.subtotal}</span><span>{formatPaise(sum.subtotal)}</span></p>
              {gstOn && <p className="flex justify-between text-cream/80"><span>GST</span><span>{formatPaise(sum.gst)}</span></p>}
              {tds > 0 && <p className="flex justify-between text-cream/80"><span>− TDS</span><span>{formatPaise(sum.tds)}</span></p>}
              <p className="mt-2 flex justify-between font-display text-2xl font-extrabold"><span>{k.youGet}</span><span>{formatPaise(sum.total - sum.tds)}</span></p>
            </section>

            <Notice>{error}</Notice>
            <div className="sticky bottom-0 -mx-5 space-y-2 border-t border-line bg-cream/95 px-5 py-3 backdrop-blur lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:px-0">
              <button disabled={pending || sum.subtotal <= 0 || !phoneOk} onClick={send} className={`${btnPrimary} w-full`}>{pending ? t.common.saving : k.send}</button>
              <div className="flex gap-2">
                <button disabled={pending || sum.subtotal <= 0} onClick={save} className={`${btnLight} flex-1`}>{k.saveDraft}</button>
                {id && <button disabled={pending} onClick={() => confirm(k.deleteConfirm) && run(() => deleteDraftInvoice(id), () => router.replace(`/app/deals/${p.dealId}`))} className={`${btnLight} flex-1 text-late`}>{t.common.remove}</button>}
              </div>
            </div>
          </>
        )}
      </div>
      <div className="mt-8 lg:mt-0">
        <p className="mb-2 text-sm font-bold text-ink-soft">{k.preview}</p>
        <InvoiceView d={preview} />
      </div>
    </div>
  );
}
