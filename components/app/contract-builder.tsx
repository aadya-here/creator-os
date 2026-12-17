"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { PLATFORMS, type Clauses } from "@/lib/app/contract";
import { shareDoc } from "@/lib/app/share-client";
import { ContractView } from "../share/contract-view";
import { btnLight, btnPrimary, card, Field, Notice, useRun, useT } from "../ui";
import { useActions } from "./actions";

const Pills = <T extends string | number>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) => (
  <div>
    <p className="mb-1.5 text-sm font-bold">{label}</p>
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(([v, text]) => (
        <button key={String(v)} role="radio" aria-checked={value === v} onClick={() => onPick(v)} className={`min-h-11 rounded-full px-4 text-sm font-semibold ${value === v ? "bg-ink text-cream" : "bg-ink/5"}`}>{text}</button>
      ))}
    </div>
  </div>
);

export function ContractBuilder({ dealId, brandPhone, initial, contract }: { dealId: string; brandPhone: string | null; initial: Clauses; contract: { id: string; status: string; token: string; manual: boolean } | null }) {
  const { saveContractDraft, sendContract } = useActions();
  const { t } = useT();
  const router = useRouter();
  const { run, pending, error } = useRun();
  const [c, setC] = useState(initial);
  const [saved, setSaved] = useState(false);
  const sent = !!contract && contract.status !== "draft";
  const set = (patch: Partial<Clauses>) => { setC({ ...c, ...patch }); setSaved(false); };
  const k = t.contract;

  const save = () => run(() => saveContractDraft(dealId, c), () => setSaved(true));
  const send = () =>
    run(async () => {
      const s = await saveContractDraft(dealId, c);
      if (!s.ok) return s;
      const r = await sendContract(s.id);
      if (!r.ok) return r;
      await shareDoc({ title: "Agreement", text: k.shareText(c.creatorName, c.brandName), url: `${location.origin}/c/${r.token}`, pdfUrl: `/api/pdf/contract/${r.token}`, phone: brandPhone });
      return r;
    }, () => router.replace(`/app/deals/${dealId}`));

  const again = () => contract && shareDoc({ title: "Agreement", text: k.shareText(c.creatorName, c.brandName), url: `${location.origin}/c/${contract.token}`, pdfUrl: `/api/pdf/contract/${contract.token}`, phone: brandPhone });

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,26rem)_1fr] lg:gap-8">
      <div className="space-y-5">
        <Link href={`/app/deals/${dealId}`} className="inline-flex min-h-11 items-center font-semibold text-ink-soft">← {t.common.back}</Link>
        <h1 className="font-display text-3xl font-extrabold">{k.title}</h1>

        {sent ? (
          <section className={card}>
            <p className="font-semibold">{contract!.manual ? k.manualSent : k.alreadySent(k.status[contract!.status as "sent" | "viewed" | "accepted"])}</p>
            {!contract!.manual && <button onClick={again} className={`${btnPrimary} mt-4 w-full`}>{k.shareAgain}</button>}
            <Link href={`/app/deals/${dealId}`} className={`${btnLight} mt-2 w-full`}>{t.common.back}</Link>
          </section>
        ) : (
          <>
            <section className={`${card} space-y-4`}>
              <Field label={k.you} value={c.creatorName} onCommit={(v) => set({ creatorName: v })} />
              <Field label={k.yourAddress} value={c.creatorAddress} multiline onCommit={(v) => set({ creatorAddress: v })} />
              <Field label={k.brand} value={c.brandName} onCommit={(v) => set({ brandName: v })} />
              <Field label={k.brandAddress} value={c.brandAddress} multiline onCommit={(v) => set({ brandAddress: v })} />
            </section>
            <section className={`${card} space-y-5`}>
              <Pills label={k.advance} value={c.advancePct} options={[[0, k.none], [25, "25%"], [50, "50%"]]} onPick={(v) => set({ advancePct: v })} />
              <Field label={k.terms} value={String(c.paymentTermsDays)} inputMode="numeric" onCommit={(v) => set({ paymentTermsDays: Math.min(365, Number(v) || 0) })} />
              <Pills label={k.usage} value={c.usageMonths} options={[[0, k.noUsage], [3, k.months(3)], [6, k.months(6)], [12, k.months(12)], [24, k.months(24)]]} onPick={(v) => set({ usageMonths: v })} />
              {c.usageMonths > 0 && (
                <>
                  <div>
                    <p className="mb-1.5 text-sm font-bold">{k.platforms}</p>
                    <div className="flex flex-wrap gap-2">
                      {PLATFORMS.map((p) => {
                        const on = c.platforms.includes(p);
                        return <button key={p} aria-pressed={on} onClick={() => set({ platforms: on ? c.platforms.filter((x) => x !== p) : [...c.platforms, p] })} className={`min-h-11 rounded-full px-4 text-sm font-semibold ${on ? "bg-ink text-cream" : "bg-ink/5"}`}>{p}</button>;
                      })}
                    </div>
                  </div>
                  <Pills label={k.ads} value={c.paidAmplification ? 1 : 0} options={[[0, k.adsNo], [1, k.adsYes]]} onPick={(v) => set({ paidAmplification: v === 1 })} />
                </>
              )}
              <Pills label={k.exclusivity} value={c.exclusivityDays} options={[[0, k.none], [30, k.days(30)], [60, k.days(60)], [90, k.days(90)]]} onPick={(v) => set({ exclusivityDays: v })} />
              {c.exclusivityDays > 0 && <Field label={k.category} value={c.exclusivityCategory} onCommit={(v) => set({ exclusivityCategory: v })} placeholder={k.categoryHint} />}
              <Pills label={k.revisions} value={c.revisions} options={[[1, "1"], [2, "2"], [3, "3"]]} onPick={(v) => set({ revisions: v })} />
              <Pills label={k.cancellation} value={c.cancellation} options={[["flexible", k.flexible], ["standard", k.standard], ["strict", k.strict]]} onPick={(v) => set({ cancellation: v })} />
            </section>
            <Notice>{error}</Notice>
            <div className="sticky bottom-0 -mx-5 space-y-2 border-t border-line bg-cream/95 px-5 py-3 backdrop-blur lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:px-0">
              <button disabled={pending} onClick={send} className={`${btnPrimary} w-full`}>{pending ? t.common.saving : k.send}</button>
              <button disabled={pending} onClick={save} className={`${btnLight} w-full`}>{saved ? `✓ ${k.saved}` : k.saveDraft}</button>
            </div>
          </>
        )}
      </div>
      <div className="mt-8 lg:mt-0">
        <p className="mb-2 text-sm font-bold text-ink-soft">{k.preview}</p>
        <ContractView c={c} />
      </div>
    </div>
  );
}
