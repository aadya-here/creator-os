"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { addDays, fmtDate } from "@/lib/app/dates";
import { Empty, Notice, PageTitle, Sheet, btnLight, btnPrimary, card, input, useRun, useT } from "../ui";
import { useActions } from "./actions";
import type { Block } from "./types";

export type CalItem = { id: string; dealId: string; date: string; kind: "shoot" | "due" | "invoice"; label: string; brand: string; color: number };
const COLORS = ["bg-primary", "bg-accent", "bg-paid", "bg-due", "bg-navy-2", "bg-ink-soft"];

export function CalendarView({ items, today, blocks = [] }: { items: CalItem[]; today: string; blocks?: Block[] }) {
  const { t, locale } = useT();
  const { blockDay, unblockDay } = useActions();
  const router = useRouter();
  const { run, pending, error } = useRun();
  const [mode, setMode] = useState<"week" | "month">("week");
  const [offset, setOffset] = useState(0);
  const [blocking, setBlocking] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const blockOn = (d: string) => blocks.find((b) => b.date === d);
  const saveBlock = () => blocking && run(() => blockDay(blocking, note), () => { setBlocking(null); setNote(""); router.refresh(); });
  const unblock = (d: string) => run(() => unblockDay(d), () => router.refresh());

  const base = new Date(`${today}T12:00:00Z`);
  let days: string[];
  let title: string;
  if (mode === "week") {
    const start = addDays(today, -((base.getUTCDay() + 6) % 7) + offset * 7);
    days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    title = `${new Date(`${days[0]}T12:00:00`).toLocaleDateString(locale, { day: "numeric", month: "short" })} – ${new Date(`${days[6]}T12:00:00`).toLocaleDateString(locale, { day: "numeric", month: "short" })}`;
  } else {
    const first = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + offset, 1, 12));
    const start = addDays(first.toISOString().slice(0, 10), -((first.getUTCDay() + 6) % 7));
    days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
    title = first.toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" });
  }
  const monthOf = (d: string) => d.slice(0, 7);
  const curMonth = mode === "month" ? monthOf(days[10]) : "";
  const by = (d: string) => items.filter((i) => i.date === d);
  const inRange = items.filter((i) => i.date >= days[0] && i.date <= days[days.length - 1]);
  const clashes = inRange.filter((i) => i.kind !== "invoice" && blockOn(i.date));
  const weekday = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(locale, { weekday: "short" });

  return (
    <>
      <PageTitle aside={
        <div role="group" aria-label={t.calendar.view} className="flex gap-1 rounded-full bg-ink/5 p-1 text-sm font-semibold">
          {(["week", "month"] as const).map((m) => <button key={m} aria-pressed={mode === m} onClick={() => { setMode(m); setOffset(0); }} className={`min-h-11 rounded-full px-4 ${mode === m ? "bg-ink text-cream" : "text-ink-soft"}`}>{t.calendar[m]}</button>)}
        </div>
      }>{t.tabs.calendar}</PageTitle>
      <div className="mb-4 flex items-center justify-between">
        <button onClick={() => setOffset(offset - 1)} aria-label={t.calendar.prev} className="grid size-11 place-items-center rounded-full bg-ink/5 text-xl">‹</button>
        <p className="font-bold">{title}</p>
        <button onClick={() => setOffset(offset + 1)} aria-label={t.calendar.next} className="grid size-11 place-items-center rounded-full bg-ink/5 text-xl">›</button>
      </div>

      {mode === "week" ? (
        <ul className="grid gap-2 lg:grid-cols-7">
          {days.map((d) => (
            <li key={d} className={`rounded-2xl border p-3 ${d === today ? "border-accent bg-accent-soft" : blockOn(d) ? "border-dashed border-ink-soft bg-surface-2" : "border-line bg-paper"}`}>
              <p className="mb-2 text-sm font-bold">{weekday(d)} <span className="font-normal text-ink-soft">{Number(d.slice(8))}</span></p>
              {blockOn(d) && (
                <div className="mb-1.5 flex items-center justify-between gap-2 rounded-xl bg-ink/5 px-2 text-sm">
                  <span className="min-w-0 py-2"><span className="block font-semibold">⛔ {t.calendar.blocked}</span>{blockOn(d)!.note && <span className="block truncate text-xs text-ink-soft">{blockOn(d)!.note}</span>}</span>
                  <button disabled={pending} onClick={() => unblock(d)} className="min-h-11 shrink-0 px-1 text-xs font-bold underline">{t.calendar.unblock}</button>
                </div>
              )}
              {by(d).length === 0 ? (!blockOn(d) && <p className="text-xs text-ink-soft">—</p>) : by(d).map((i) => (
                <Link key={i.id} href={`/app/deals/${i.dealId}`} className="mb-1.5 flex min-h-11 items-center gap-2 rounded-xl bg-ink/5 px-2 text-sm">
                  <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${COLORS[i.color % COLORS.length]}`} />
                  <span className="min-w-0"><span className="block truncate font-semibold">{i.brand}</span><span className="block truncate text-xs text-ink-soft">{t.calendar[i.kind]} · {i.label}</span></span>
                </Link>
              ))}
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid grid-cols-7 gap-1">
          {days.slice(0, 7).map((d) => <p key={d} className="text-center text-xs font-bold text-ink-soft">{weekday(d)}</p>)}
          {days.map((d) => (
            <div key={d} className={`min-h-16 rounded-xl p-1 text-xs ${monthOf(d) === curMonth ? (blockOn(d) ? "border border-dashed border-ink-soft bg-surface-2" : "bg-paper") : "opacity-40"} ${d === today ? "ring-2 ring-accent" : ""}`}>
              <p className="font-semibold">{Number(d.slice(8))}{blockOn(d) && <span className="sr-only"> {t.calendar.blocked}</span>}{blockOn(d) && <span aria-hidden> ⛔</span>}</p>
              <div className="mt-1 flex flex-wrap gap-0.5">{by(d).map((i) => <Link key={i.id} href={`/app/deals/${i.dealId}`} aria-label={`${i.brand} ${t.calendar[i.kind]}`} className={`size-3 rounded-full ${COLORS[i.color % COLORS.length]}`} />)}</div>
            </div>
          ))}
        </div>
      )}
      {clashes.length > 0 && (
        <div role="status" className="mt-4 rounded-2xl bg-accent-soft p-3 text-sm text-ink">
          <p className="font-bold">{t.calendar.clash}</p>
          <ul className="mt-1">{clashes.map((i) => <li key={i.id}><Link href={`/app/deals/${i.dealId}`} className="inline-flex min-h-11 items-center underline">{fmtDate(i.date, locale)} · {i.brand} · {t.calendar[i.kind]}</Link></li>)}</ul>
        </div>
      )}
      <button onClick={() => setBlocking(today)} className={`${btnLight} mt-4 w-full sm:w-auto`}>⛔ {t.calendar.block}</button>
      {inRange.length === 0 && <div className="mt-6"><Empty title={t.calendar.empty} body={t.calendar.emptyBody} /></div>}
      <p className={`${card} mt-6 text-sm text-ink-soft`}>{t.calendar.legend}</p>
      <Notice>{blocking === null ? error : null}</Notice>

      <Sheet open={blocking !== null} onClose={() => setBlocking(null)} title={t.calendar.blockTitle}>
        <p className="mb-4 text-ink-soft">{t.calendar.blockBody}</p>
        <label htmlFor="block-date" className="mb-1.5 block text-sm font-bold">{t.calendar.blockDate}</label>
        <input id="block-date" type="date" min={today} value={blocking ?? today} onChange={(e) => setBlocking(e.target.value)} className={input} />
        <label htmlFor="block-note" className="mt-4 mb-1.5 block text-sm font-bold">{t.calendar.blockNote}</label>
        <input id="block-note" maxLength={200} value={note} placeholder={t.calendar.blockNoteHint} onChange={(e) => setNote(e.target.value)} className={input} />
        <Notice>{error}</Notice>
        <button disabled={pending || !blocking} onClick={saveBlock} className={`${btnPrimary} mt-5 w-full`}>{pending ? t.common.saving : t.calendar.blockSave}</button>
      </Sheet>
    </>
  );
}
