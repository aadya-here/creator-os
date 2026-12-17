"use client";

import { formatPaise } from "@/lib/app/money";
import { card, Empty, PageTitle, useT } from "../ui";

export type IncomeData = {
  thisMonth: number; toCome: number; overdue: number; pipeline: number;
  months: { key: string; paise: number }[]; brands: { name: string; paise: number }[];
  fy: string; gst: number; tds: number;
};

export function IncomeView({ d }: { d: IncomeData }) {
  const { t, locale } = useT();
  const max = Math.max(1, ...d.months.map((m) => m.paise));
  const brandMax = Math.max(1, ...d.brands.map((b) => b.paise));
  const mname = (k: string) => new Date(`${k}-15T12:00:00`).toLocaleDateString(locale, { month: "short" });
  const empty = d.months.every((m) => m.paise === 0) && d.toCome === 0 && d.pipeline === 0;
  return (
    <>
      <PageTitle>{t.tabs.income}</PageTitle>
      {empty ? <Empty title={t.income.emptyTitle} body={t.income.emptyBody} /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div data-theme="light" className="col-span-2 rounded-[1.75rem] bg-ink p-5 text-cream lg:col-span-1"><p className="text-sm text-cream/70">{t.income.thisMonth}</p><p className="font-display text-3xl font-extrabold">{formatPaise(d.thisMonth)}</p></div>
            <div className={card}><p className="text-sm text-ink-soft">{t.income.toCome}</p><p className="font-display text-2xl font-extrabold">{formatPaise(d.toCome)}</p></div>
            <div className={card}><p className="text-sm text-ink-soft">{t.income.overdue}</p><p className={`font-display text-2xl font-extrabold ${d.overdue ? "text-late" : ""}`}>{formatPaise(d.overdue)}</p></div>
            <div className={card}><p className="text-sm text-ink-soft">{t.income.pipeline}</p><p className="font-display text-2xl font-extrabold">{formatPaise(d.pipeline)}</p></div>
          </div>

          <section className={card} aria-labelledby="inc-m">
            <h2 id="inc-m" className="mb-4 font-display text-xl font-extrabold">{t.income.byMonth}</h2>
            <ul className="flex h-44 items-end gap-2">
              {d.months.map((m) => (
                <li key={m.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                  <span className="text-[11px] text-ink-soft">{m.paise ? formatPaise(m.paise).replace(/\.00$/, "") : ""}</span>
                  <span className="w-full rounded-t-lg bg-coral" style={{ height: `${Math.max(m.paise ? 4 : 1, (m.paise / max) * 100)}%`, opacity: m.paise ? 1 : 0.2 }} />
                  <span className="text-xs font-semibold">{mname(m.key)}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className={card} aria-labelledby="inc-b">
              <h2 id="inc-b" className="mb-3 font-display text-xl font-extrabold">{t.income.byBrand}</h2>
              {d.brands.length === 0 ? <p className="text-ink-soft">—</p> : (
                <ul className="space-y-3">{d.brands.map((b) => (
                  <li key={b.name}><p className="flex justify-between text-sm font-semibold"><span className="truncate">{b.name}</span><span>{formatPaise(b.paise)}</span></p><span className="mt-1 block h-2 rounded-full bg-ink/5"><span className="block h-2 rounded-full bg-ink" style={{ width: `${(b.paise / brandMax) * 100}%` }} /></span></li>
                ))}</ul>
              )}
            </section>
            <section className={card} aria-labelledby="inc-t">
              <h2 id="inc-t" className="mb-1 font-display text-xl font-extrabold">{t.income.taxTitle(d.fy)}</h2>
              <p className="mb-3 text-sm text-ink-soft">{t.income.taxNote}</p>
              <p className="flex justify-between py-1"><span>{t.income.gstCollected}</span><span className="font-bold">{formatPaise(d.gst)}</span></p>
              <p className="flex justify-between py-1"><span>{t.income.tdsDeducted}</span><span className="font-bold">{formatPaise(d.tds)}</span></p>
            </section>
          </div>
        </div>
      )}
    </>
  );
}
