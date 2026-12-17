"use client";

import { m } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";

import { fmtDate } from "@/lib/app/dates";
import { formatPaise } from "@/lib/app/money";
import { flushQueue, queueStore } from "@/lib/app/queue";
import { predictNext, sequence, stageName, type StageRow } from "@/lib/app/stages";
import { btnPrimary, Chip, Empty, errText, useT } from "../ui";
import { GateSheet, type Gate } from "./gate-sheet";
import { useActions } from "./actions";

export type BoardDeal = {
  id: string;
  brand_name: string | null;
  value_paise: number;
  stage_id: string;
  stage_key: string | null;
  stage_name: string | null;
  stage_position: number;
  deliverables_total: number;
  deliverables_approved: number;
  next_due_date: string | null;
  missing_info: boolean;
};

/* the sample deal can be dismissed, and the list/columns choice is remembered on this phone */
const prefs = (key: string) => {
  const subs = new Set<() => void>();
  return {
    subscribe: (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb); }; },
    get: () => localStorage.getItem(key) ?? "",
    set: (v: string) => { localStorage.setItem(key, v); subs.forEach((s) => s()); },
  };
};
const sampleStore = prefs("kolabo-hide-sample");
const viewStore = prefs("kolabo-view");

type View = "auto" | "list" | "columns";

export function Pipeline({ deals, stages, today, added }: { deals: BoardDeal[]; stages: StageRow[]; today: string; added?: string }) {
  const { moveDeal } = useActions();
  const { t, locale } = useT();
  const router = useRouter();
  const sampleHidden = useSyncExternalStore(sampleStore.subscribe, sampleStore.get, () => "1") === "1";
  const stored = useSyncExternalStore(viewStore.subscribe, viewStore.get, () => "");
  const view: View = stored === "list" || stored === "columns" ? stored : "auto";
  const queued = useSyncExternalStore(queueStore.subscribe, queueStore.get, queueStore.server);

  const [opt, setOpt] = useState<Record<string, { from: string; to: string }>>({});
  const [gate, setGate] = useState<Gate | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // replay moves made offline, now and whenever the connection returns
  useEffect(() => {
    const go = () => flushQueue((id) => moveDeal(id, { skip: true })).then((did) => did && router.refresh());
    go();
    window.addEventListener("online", go);
    return () => window.removeEventListener("online", go);
  }, [router, moveDeal]);

  const byId = new Map(stages.map((s) => [s.id, s]));
  const label = (id: string) => (byId.get(id) ? stageName(t.stages, byId.get(id)!) : "");
  const stageOf = (d: BoardDeal) => (opt[d.id]?.from === d.stage_id ? opt[d.id].to : d.stage_id);

  const move = async (d: BoardDeal) => {
    const next = predictNext(stages, stageOf(d));
    if (!next) return;
    setToast(null);
    setOpt((o) => ({ ...o, [d.id]: { from: d.stage_id, to: next.id } }));
    const clear = () => setOpt((o) => Object.fromEntries(Object.entries(o).filter(([id]) => id !== d.id)));
    if (!navigator.onLine) { queueStore.push(d.id); return; }
    const r = await moveDeal(d.id).catch(() => null);
    if (!r) { queueStore.push(d.id); return; } // lost connection mid-way: keep it for later
    if (r.ok) return router.refresh();
    clear();
    if (r.needs) setGate({ dealId: d.id, kind: r.needs, stageLabel: r.toId ? label(r.toId) : "", brand: d.brand_name ?? undefined });
    else setToast(errText(t, r.error));
  };

  const total = deals.reduce((n, d) => n + Number(d.value_paise), 0);
  const { pre, work, post } = sequence(stages);
  const visible = [...pre, ...work, ...post];
  const grouped = visible.map((s) => ({ stage: s, deals: deals.filter((d) => stageOf(d) === s.id) }));
  const sum = (l: BoardDeal[]) => l.reduce((n, d) => n + Number(d.value_paise), 0);
  // late or due today first, then deals missing details
  const needs = deals
    .map((d) => ({ d, why: d.next_due_date && d.next_due_date < today ? "overdue" as const : d.next_due_date === today ? "today" as const : d.missing_info ? "missing" as const : null }))
    .filter((x): x is { d: BoardDeal; why: "overdue" | "today" | "missing" } => x.why !== null)
    .sort((a, b) => ["overdue", "today", "missing"].indexOf(a.why) - ["overdue", "today", "missing"].indexOf(b.why));

  const card = (d: BoardDeal) => {
    const sid = stageOf(d);
    const next = predictNext(stages, sid);
    const overdue = !!d.next_due_date && d.next_due_date < today;
    const isQueued = queued.some((q) => q.dealId === d.id);
    const nextLabel = next ? (next.key === "payment_received" ? t.pipeline.markPaid : t.pipeline.moveTo(stageName(t.stages, next))) : null;
    return (
      <m.li key={d.id} layout="position" initial={d.id === added ? { opacity: 0, scale: 0.94 } : false} animate={{ opacity: 1, scale: 1 }} className={`rounded-3xl border bg-paper ${d.id === added ? "border-coral shadow-lg shadow-coral/15" : "border-line"}`}>
        <Link href={`/app/deals/${d.id}`} className="block p-4 pb-3">
          <span className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate font-display text-lg font-bold">{d.brand_name}</span>
            <span className="shrink-0 font-display text-lg font-extrabold">{formatPaise(Number(d.value_paise))}</span>
          </span>
          <span className="mt-2 flex flex-wrap gap-2">
            {d.next_due_date && <Chip tone={overdue ? "bad" : "plain"}>{overdue ? `${t.pipeline.overdue} · ` : `${t.pipeline.due} `}{fmtDate(d.next_due_date, locale)}</Chip>}
            {d.deliverables_total > 0 && <Chip tone="good">{t.pipeline.approved(d.deliverables_approved, d.deliverables_total)}</Chip>}
            {d.missing_info && <Chip tone="warn">⚠ {t.pipeline.missing}</Chip>}
            {isQueued && <Chip tone="dark">{t.pipeline.willSync}</Chip>}
          </span>
        </Link>
        {nextLabel && (
          <button onClick={() => move(d)} disabled={isQueued} className="mx-4 mb-3 min-h-11 w-[calc(100%-2rem)] rounded-2xl bg-ink/5 px-3 text-sm font-bold active:bg-ink/10 disabled:opacity-60">
            {nextLabel} →
          </button>
        )}
      </m.li>
    );
  };

  const hideCls = { list: view === "columns" ? "hidden" : view === "auto" ? "lg:hidden" : "", cols: view === "list" ? "hidden" : view === "auto" ? "hidden lg:block" : "" };

  return (
    <>

      <div className="mt-2 flex flex-wrap items-end justify-between gap-4 lg:mt-0">
        <section data-theme="light" className="min-w-0 flex-1 basis-full rounded-[1.75rem] bg-ink p-5 text-cream sm:basis-auto lg:max-w-sm">
          <p className="text-sm text-cream/70">{t.pipeline.inPipeline}</p>
          <p className="mt-1 font-display text-4xl font-extrabold">{formatPaise(total)}</p>
          <p className="mt-1 text-sm text-cream/70">{t.pipeline.deals(deals.length)}</p>
        </section>
        <div role="group" aria-label={t.pipeline.view} className="flex gap-1 rounded-full bg-ink/5 p-1 text-sm font-semibold">
          {(["list", "columns"] as const).map((v) => {
            const on = view === v; // "auto" = columns on wide screens, list on phones, so neither is pinned
            return <button key={v} aria-pressed={on} onClick={() => viewStore.set(v)} className={`min-h-11 rounded-full px-4 ${on ? "bg-ink text-cream" : "text-ink-soft"}`}>{t.pipeline[v]}</button>;
          })}
        </div>
      </div>
      <h1 className="sr-only">{t.pipeline.title}</h1>
      {toast && <p role="alert" className="mt-4 rounded-2xl bg-late-soft p-3 text-sm font-semibold text-late">{toast}</p>}
      {needs.length > 0 && (
        <section aria-labelledby="needs" className="mt-6 rounded-3xl border border-accent bg-accent-soft p-4 text-ink">
          <h2 id="needs" className="mb-2 text-sm font-bold">{t.pipeline.needsYou} · {needs.length}</h2>
          <ul className="flex flex-wrap gap-2">
            {needs.map(({ d, why }) => (
              <li key={d.id}>
                <Link href={`/app/deals/${d.id}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-paper px-3 text-sm font-semibold">
                  <span aria-hidden className={`size-2 rounded-full ${why === "overdue" ? "bg-late" : why === "today" ? "bg-accent" : "bg-ink-soft"}`} />
                  {d.brand_name} <span className="font-normal text-ink-soft">· {t.pipeline.needsWhy[why]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {deals.length === 0 ? (
        <section className="mt-8">
          <Empty title={t.pipeline.emptyTitle} body={t.pipeline.emptyBody} action={<Link href="/app/deals/new" className={btnPrimary}>{t.pipeline.add}</Link>} />
          {!sampleHidden && (
            <div className="mx-auto mt-6 max-w-md rounded-3xl border border-dashed border-line p-4">
              <p className="mb-3 text-xs font-bold text-ink-soft uppercase">{t.pipeline.sample} · {t.stages.draft}</p>
              <div className="rounded-3xl border border-line bg-paper p-4">
                <span className="flex items-baseline justify-between"><span className="font-display text-lg font-bold">{t.pipeline.sampleBrand}</span><span className="font-display text-lg font-extrabold">{formatPaise(1500000)}</span></span>
                <span className="mt-2 flex gap-2"><Chip tone="good">{t.pipeline.approved(2, 3)}</Chip></span>
              </div>
              <p className="mt-3 text-sm text-ink-soft">{t.pipeline.sampleNote}</p>
              <button onClick={() => sampleStore.set("1")} className="min-h-11 text-sm font-semibold underline">{t.pipeline.hide}</button>
            </div>
          )}
        </section>
      ) : (
        <>
          {/* list: deals grouped by stage, one column of cards */}
          <div className={hideCls.list}>
            {grouped.filter((g) => g.deals.length).map(({ stage, deals: l }) => (
              <section key={stage.id} className="mt-7">
                <h2 className="mb-3 flex items-baseline justify-between gap-3 text-sm font-bold">
                  <span>{stageName(t.stages, stage)} · {l.length}</span>
                  <span className="text-ink-soft">{formatPaise(sum(l))}</span>
                </h2>
                <ul className="space-y-3">{l.map(card)}</ul>
              </section>
            ))}
          </div>

          {/* columns: one per stage, scrolling sideways */}
          <div className={`mt-6 ${hideCls.cols}`}>
            <div className="-mx-5 flex snap-x gap-4 overflow-x-auto px-5 pb-6 lg:mx-0 lg:px-0">
              {grouped.map(({ stage, deals: l }) => (
                <section key={stage.id} aria-label={stageName(t.stages, stage)} className="w-72 shrink-0 snap-start rounded-3xl bg-ink/[0.04] p-3">
                  <h2 className="mb-3 flex items-baseline justify-between gap-2 px-1 text-sm font-bold">
                    <span className="truncate">{stageName(t.stages, stage)} · {l.length}</span>
                    <span className="shrink-0 text-ink-soft">{formatPaise(sum(l))}</span>
                  </h2>
                  <ul className="space-y-3">{l.map(card)}</ul>
                </section>
              ))}
            </div>
          </div>
        </>
      )}

      <Link href="/app/deals/new" className="fixed right-[max(1.25rem,calc(50%-12.5rem))] bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 flex min-h-14 items-center gap-2 rounded-full bg-coral px-6 font-bold text-on-primary shadow-xl shadow-coral/30 lg:hidden">
        <span aria-hidden className="text-xl leading-none">+</span> {t.pipeline.add}
      </Link>

      <GateSheet gate={gate} onClose={(moved) => { setGate(null); if (moved) router.refresh(); }} />
    </>
  );
}
