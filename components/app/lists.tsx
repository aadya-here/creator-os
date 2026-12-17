"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { financialYear, fmtDate, fmtTime, toIso } from "@/lib/app/dates";
import { formatPaise } from "@/lib/app/money";
import type { Speed } from "@/lib/app/pay-speed";
import { Chip, card, Empty, input, PageTitle, useRun, useT } from "../ui";
import { BrandForm } from "./brand-form";
import type { Brand } from "./types";
import { useActions } from "./actions";

export type BrandRow = { id: string; name: string; contact: string | null; deals: number; billed: number; late: boolean; avgDays: number | null; speed: Speed };

export function BrandsList({ rows }: { rows: BrandRow[] }) {
  const { t } = useT();
  const [show, setShow] = useState<"all" | "fast" | "late">("all");
  const shown = show === "all" ? rows : rows.filter((r) => r.speed === show);
  const count = (k: "fast" | "late") => rows.filter((r) => r.speed === k).length;
  return (
    <>
      <PageTitle>{t.tabs.brands}</PageTitle>
      {rows.length > 0 && (
        <div role="radiogroup" aria-label={t.brand.filter} className="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5 lg:mx-0 lg:px-0">
          {(["all", "fast", "late"] as const).map((k) => (
            <button key={k} role="radio" aria-checked={show === k} onClick={() => setShow(k)} className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${show === k ? "bg-ink text-cream" : "bg-ink/5"}`}>
              {t.brand[k]}{k !== "all" && <span className="ml-1.5 opacity-70">{count(k)}</span>}
            </button>
          ))}
        </div>
      )}
      {rows.length === 0 ? (
        <Empty title={t.brand.emptyTitle} body={t.brand.emptyBody} />
      ) : shown.length === 0 ? (
        <p className="py-8 text-center text-ink-soft">{t.brand.noneFilter}</p>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {shown.map((r) => (
            <li key={r.id}>
              <Link href={`/app/brands/${r.id}`} className={`${card} block`}>
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate font-display text-lg font-bold">{r.name}</span>
                  <span className="shrink-0 font-display text-lg font-extrabold">{formatPaise(r.billed)}</span>
                </span>
                <span className="mt-2 flex flex-wrap gap-2">
                  <Chip>{t.brand.dealsCount(r.deals)}</Chip>
                  {r.speed === "fast" && <Chip tone="good">{t.brand.fast}</Chip>}
                  {r.speed === "late" && <Chip tone="bad">{t.brand.late}</Chip>}
                  {r.avgDays !== null && <Chip>{t.brand.usual(r.avgDays)}</Chip>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export type BrandDeal = { id: string; title: string | null; value: number; stage: string; status: string };

export function BrandDetail({ brand, deals, billed, avgDays, lateCount }: { brand: Brand; deals: BrandDeal[]; billed: number; avgDays: number | null; lateCount: number }) {
  const { t } = useT();
  return (
    <div className="lg:grid lg:grid-cols-[1fr_22rem] lg:gap-8">
      <div>
        <Link href="/app/brands" className="inline-flex min-h-11 items-center font-semibold text-ink-soft">← {t.tabs.brands}</Link>
        <h1 className="mt-2 mb-5 font-display text-3xl font-extrabold">{brand.name}</h1>
        <div className="mb-6 grid grid-cols-3 gap-3 text-center">
          <div className={card}><p className="font-display text-xl font-extrabold">{formatPaise(billed)}</p><p className="text-xs text-ink-soft">{t.brand.billed}</p></div>
          <div className={card}><p className="font-display text-xl font-extrabold">{avgDays === null ? "—" : t.brand.days(avgDays)}</p><p className="text-xs text-ink-soft">{t.brand.avgPay}</p></div>
          <div className={card}><p className="font-display text-xl font-extrabold">{lateCount}</p><p className="text-xs text-ink-soft">{t.brand.lateCount}</p></div>
        </div>
        <h2 className="mb-3 font-display text-xl font-extrabold">{t.brand.history}</h2>
        <ul className="space-y-3">
          {deals.map((d) => (
            <li key={d.id}>
              <Link href={`/app/deals/${d.id}`} className={`${card} flex items-baseline justify-between gap-3`}>
                <span className="min-w-0"><span className="block truncate font-bold">{d.title || t.brand.untitled}</span><span className="text-sm text-ink-soft">{t.stages[d.stage] ?? ""}</span></span>
                <span className="font-display font-extrabold">{formatPaise(d.value)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <aside className={`${card} mt-6 h-fit lg:mt-0`}><BrandForm brand={brand} withName /></aside>
    </div>
  );
}

/** onTime: paid by the invoice due date (null when there was no paid invoice). */
export type ArchiveRow = { id: string; brand: string; title: string | null; value: number; stage: string; status: string; at: string | null; onTime?: boolean | null };

export function ArchiveList({ rows }: { rows: ArchiveRow[] }) {
  const { t, locale } = useT();
  const a = t.archive;
  const [q, setQ] = useState("");
  const [fy, setFy] = useState("");
  const [brand, setBrand] = useState("");
  const [status, setStatus] = useState<"" | "archived" | "cancelled">("");
  const fyOf = (r: ArchiveRow) => (r.at ? financialYear(toIso(r.at)) : "");
  const years = useMemo(() => [...new Set(rows.map(fyOf).filter(Boolean))].sort().reverse(), [rows]);
  const brands = useMemo(() => [...new Set(rows.map((r) => r.brand).filter(Boolean))].sort((x, y) => x.localeCompare(y)), [rows]);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) =>
      (!needle || `${r.brand} ${r.title ?? ""}`.toLowerCase().includes(needle)) &&
      (!fy || fyOf(r) === fy) && (!brand || r.brand === brand) && (!status || r.status === status));
  }, [rows, q, fy, brand, status]);
  const judged = shown.filter((r) => r.onTime !== undefined && r.onTime !== null);
  const pct = judged.length ? Math.round((judged.filter((r) => r.onTime).length / judged.length) * 100) : null;
  const filtered = !!(q || fy || brand || status);
  const select = `${input} min-h-11 pr-8 text-sm`;
  return (
    <>
      <PageTitle>{t.nav.archive}</PageTitle>
      <input type="search" aria-label={t.common.search} placeholder={t.common.search} value={q} onChange={(e) => setQ(e.target.value)} className={`${input} mb-3`} />
      {rows.length > 0 && (
        <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:max-w-2xl">
          <select aria-label={a.fy} value={fy} onChange={(e) => setFy(e.target.value)} className={`${select} order-2 sm:order-none`}>
            <option value="">{a.allYears}</option>
            {years.map((y) => <option key={y} value={y}>FY {y}</option>)}
          </select>
          <select aria-label={a.brand} value={brand} onChange={(e) => setBrand(e.target.value)} className={`${select} order-1 col-span-2 sm:order-none sm:col-span-1`}>
            <option value="">{a.allBrands}</option>
            {brands.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
          <select aria-label={a.status} value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className={`${select} order-3 sm:order-none`}>
            <option value="">{a.any}</option>
            <option value="archived">{t.deal.status.archived}</option>
            <option value="cancelled">{t.deal.status.cancelled}</option>
          </select>
        </div>
      )}
      {rows.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-soft">
          <span>{a.total(shown.length, formatPaise(shown.filter((r) => r.status !== "cancelled").reduce((n, r) => n + r.value, 0)))}</span>
          {pct !== null && <span className="font-semibold text-ink">{a.onTime(pct, judged.length)}</span>}
          {filtered && <button onClick={() => { setQ(""); setFy(""); setBrand(""); setStatus(""); }} className="min-h-11 font-bold underline">{a.clear}</button>}
        </div>
      )}
      {shown.length === 0 ? <Empty title={rows.length ? a.noMatch : a.empty} /> : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {shown.map((r) => (
            <li key={r.id}>
              <Link href={`/app/deals/${r.id}`} className={`${card} block`}>
                <span className="flex items-baseline justify-between gap-3"><span className="truncate font-bold">{r.brand}</span><span className="font-display font-extrabold">{formatPaise(r.value)}</span></span>
                <span className="mt-1 flex flex-wrap gap-2 text-sm text-ink-soft">{r.title && <span>{r.title}</span>}{r.at && <span>{fmtDate(r.at.slice(0, 10), locale, true)}</span>}<Chip tone={r.status === "cancelled" ? "warn" : "good"}>{t.deal.status[r.status as "archived" | "cancelled"]}</Chip>{r.onTime === false && <Chip tone="bad">{a.paidLate}</Chip>}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export type Note = { id: string; kind: string; payload: { title?: string; body?: string; url?: string }; created_at: string; read_at: string | null };

export function NotificationList({ notes }: { notes: Note[] }) {
  const { markNotificationsRead } = useActions();
  const { t, locale } = useT();
  const { run, pending } = useRun();
  const unread = notes.filter((n) => !n.read_at).length;
  return (
    <>
      <PageTitle aside={unread > 0 ? <button disabled={pending} onClick={() => run(() => markNotificationsRead())} className="min-h-11 text-sm font-bold underline">{t.notifications.markRead}</button> : undefined}>{t.nav.notifications}</PageTitle>
      {notes.length === 0 ? <Empty title={t.notifications.empty} body={t.notifications.emptyBody} /> : (
        <ul className="space-y-3">
          {notes.map((n) => (
            <li key={n.id}>
              <Link href={n.payload.url ?? "/app"} className={`${card} block ${n.read_at ? "" : "border-accent"}`}>
                <p className="font-bold">{n.payload.title}</p>
                {n.payload.body && <p className="text-ink-soft">{n.payload.body}</p>}
                <p className="mt-1 text-xs text-ink-soft">{fmtTime(n.created_at, locale)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
