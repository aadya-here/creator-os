"use client";

import { useState } from "react";
import { formatPaise } from "@/lib/app/money";
import type { TaxSummary } from "@/lib/app/tax";
import { card, Empty, PageTitle, useT } from "../ui";

export type IncomeData = {
  thisMonth: number; toCome: number; overdue: number; pipeline: number;
  months: { key: string; paise: number }[]; brands: { name: string; paise: number }[];
  /** Current financial year first, then older years that have invoices or payments. */
  tax: TaxSummary[];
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
            <div className={`${card} col-span-2 lg:col-span-1`}><p className="text-sm text-ink-soft">{t.income.pipeline}</p><p className="font-display text-2xl font-extrabold">{formatPaise(d.pipeline)}</p></div>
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
            <TaxCard years={d.tax} />
          </div>
        </div>
      )}
    </>
  );
}

function TaxCard({ years }: { years: TaxSummary[] }) {
  const { t } = useT();
  const k = t.income;
  const [fy, setFy] = useState(years[0]?.fy ?? "");
  const y = years.find((x) => x.fy === fy) ?? years[0];
  if (!y) return null;
  const cols = [k.invoiced, k.gstCollected, k.tdsDeducted, k.received];
  const vals = (q: TaxSummary["total"]) => [q.invoiced, q.gst, q.tds, q.received];
  const dl = "inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-line bg-paper px-4 text-sm font-bold";
  return (
    <section className={`${card} min-w-0`} aria-labelledby="inc-t">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 id="inc-t" className="font-display text-xl font-extrabold">{k.taxTitle(y.fy)}</h2>
        {years.length > 1 && (
          <select aria-label={k.year} value={y.fy} onChange={(e) => setFy(e.target.value)} className="min-h-11 rounded-2xl border-2 border-line bg-paper px-3 text-sm font-semibold">
            {years.map((x) => <option key={x.fy} value={x.fy}>FY {x.fy}</option>)}
          </select>
        )}
      </div>
      <p className="mb-3 text-sm text-ink-soft">{k.taxNote} {k.taxCount(y.invoices.length)}</p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
        {cols.map((c, i) => <div key={c}><dt className="text-xs text-ink-soft">{c}</dt><dd className="font-display text-lg font-extrabold">{formatPaise(vals(y.total)[i])}</dd></div>)}
      </dl>
      <ul className="mt-4 divide-y divide-line sm:hidden">
        {y.quarters.map((q, i) => (
          <li key={i} className="py-2.5">
            <p className="text-sm font-semibold">Q{i + 1} <span className="font-normal text-ink-soft">{k.quarterName(i)}</span></p>
            <dl className="mt-1 grid grid-cols-2 gap-x-4 text-sm">
              {[k.invoiced, "GST", "TDS", k.received].map((c, j) => <div key={c} className="flex justify-between gap-2"><dt className="truncate text-ink-soft">{c}</dt><dd className="tabular-nums">{formatPaise(vals(q)[j])}</dd></div>)}
            </dl>
          </li>
        ))}
      </ul>
      <div className="mt-4 hidden sm:block">
        <table className="w-full text-right text-sm">
          <caption className="sr-only">{k.quarter}</caption>
          <thead className="text-xs text-ink-soft"><tr><th className="pb-2 text-left font-semibold">{k.quarter}</th>{cols.map((c) => <th key={c} className="pb-2 font-semibold">{c}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {y.quarters.map((q, i) => (
              <tr key={i}><th scope="row" className="py-2 text-left font-semibold">Q{i + 1} <span className="font-normal text-ink-soft">{k.quarterName(i)}</span></th>{vals(q).map((v, j) => <td key={j} className="py-2 tabular-nums">{formatPaise(v)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 mb-2 text-sm font-bold">{k.sendCa}</p>
      <div className="flex gap-2">
        <a href={`/api/tax/${y.fy}?format=csv`} download className={dl}>⬇ {k.csv}</a>
        <a href={`/api/tax/${y.fy}?format=pdf`} download className={dl}>⬇ {k.pdf}</a>
      </div>
    </section>
  );
}
