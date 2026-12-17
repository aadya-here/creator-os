"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { fmtDate, fmtTime } from "@/lib/app/dates";
import { formatPaise } from "@/lib/app/money";
import { Chip, card, Empty, input, PageTitle, useRun, useT } from "../ui";
import { BrandForm } from "./brand-form";
import type { Brand } from "./types";
import { useActions } from "./actions";

export type BrandRow = { id: string; name: string; contact: string | null; deals: number; billed: number; late: boolean };

export function BrandsList({ rows }: { rows: BrandRow[] }) {
  const { t } = useT();
  return (
    <>
      <PageTitle>{t.tabs.brands}</PageTitle>
      {rows.length === 0 ? (
        <Empty title={t.brand.emptyTitle} body={t.brand.emptyBody} />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/app/brands/${r.id}`} className={`${card} block`}>
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate font-display text-lg font-bold">{r.name}</span>
                  <span className="shrink-0 font-display text-lg font-extrabold">{formatPaise(r.billed)}</span>
                </span>
                <span className="mt-2 flex flex-wrap gap-2">
                  <Chip>{t.brand.dealsCount(r.deals)}</Chip>
                  {r.late && <Chip tone="warn">{t.brand.late}</Chip>}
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

export type ArchiveRow = { id: string; brand: string; title: string | null; value: number; stage: string; status: string; at: string | null };

export function ArchiveList({ rows }: { rows: ArchiveRow[] }) {
  const { t, locale } = useT();
  const [q, setQ] = useState("");
  const shown = useMemo(() => rows.filter((r) => `${r.brand} ${r.title ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())), [rows, q]);
  return (
    <>
      <PageTitle>{t.nav.archive}</PageTitle>
      <input type="search" aria-label={t.common.search} placeholder={t.common.search} value={q} onChange={(e) => setQ(e.target.value)} className={`${input} mb-5`} />
      {shown.length === 0 ? <Empty title={t.archive.empty} /> : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {shown.map((r) => (
            <li key={r.id}>
              <Link href={`/app/deals/${r.id}`} className={`${card} block`}>
                <span className="flex items-baseline justify-between gap-3"><span className="truncate font-bold">{r.brand}</span><span className="font-display font-extrabold">{formatPaise(r.value)}</span></span>
                <span className="mt-1 flex flex-wrap gap-2 text-sm text-ink-soft">{r.title && <span>{r.title}</span>}{r.at && <span>{fmtDate(r.at.slice(0, 10), locale, true)}</span>}<Chip tone={r.status === "cancelled" ? "warn" : "good"}>{t.deal.status[r.status as "archived" | "cancelled"]}</Chip></span>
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
