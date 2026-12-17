"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { type DeliverablePatch } from "@/app/app/_actions/deals";

import { fmtDate, fmtTime, toIso } from "@/lib/app/dates";
import { isOverdue } from "@/lib/app/invoice";
import { formatPaise, groupDigits } from "@/lib/app/money";
import { predictNext, sequence, stageName, type StageRow } from "@/lib/app/stages";
import { btnDark, btnLight, btnPrimary, card, Chip, errText, Field, input, Notice, useRun, useT } from "../ui";
import { BrandForm } from "./brand-form";
import { GateSheet, type Gate } from "./gate-sheet";
import type { Block, Brand, ContractRow, DealRow, Deliverable, EventRow, InvoiceRow } from "./types";
import { useActions } from "./actions";

const TYPES = ["reel", "story", "post", "video", "short", "other"] as const;

export function DealDetail(p: {
  deal: DealRow; shownStageId: string; brand: Brand; stages: StageRow[]; deliverables: Deliverable[]; events: EventRow[];
  contracts: ContractRow[]; invoices: InvoiceRow[]; today: string; undoable: boolean; blocks?: Block[];
}) {
  const { cancelDeal, moveDeal, undoPaid, updateDeal, voidInvoice } = useActions();
  const { t, locale } = useT();
  const router = useRouter();
  const { run, pending, error } = useRun();
  const [gate, setGate] = useState<Gate | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);
  const [showBrand, setShowBrand] = useState(false);
  const [busy, setBusy] = useState(false);

  const byId = new Map(p.stages.map((s) => [s.id, s]));
  const label = (id: string | null) => (id && byId.get(id) ? stageName(t.stages, byId.get(id)!) : t.deal.notStarted);
  const shown = byId.get(p.shownStageId);
  const next = predictNext(p.stages, p.shownStageId);
  const active = p.deal.status === "active";
  const sentContract = p.contracts.find((c) => c.status !== "draft");
  const draftInvoice = p.invoices.find((i) => i.status === "draft");
  const openInvoice = p.invoices.find((i) => i.status === "sent" || i.status === "viewed");
  const { work } = sequence(p.stages);
  const allApproved = p.deliverables.length > 0 && p.deliverables.every((d) => d.stage_id && byId.get(d.stage_id) && byId.get(d.stage_id)!.position >= (work[work.length - 1]?.position ?? Infinity));

  const openGate = (kind: Gate["kind"], toId?: string, deliverableId?: string) => setGate({ dealId: p.deal.id, deliverableId, kind, stageLabel: toId ? label(toId) : "", brand: p.brand.name });

  const advance = async () => {
    setMoveError(null);
    setBusy(true);
    const r = await moveDeal(p.deal.id).catch(() => null);
    setBusy(false);
    if (!r) return setMoveError(t.errors.offline);
    if (r.ok) return router.refresh();
    if (r.needs) return openGate(r.needs, r.toId);
    setMoveError(errText(t, r.error));
  };

  // the one button that matters for where the deal is now (PRD §6.3)
  const primary = (() => {
    if (!active) return null;
    if (openInvoice) return { label: t.deal.markPaid, onClick: () => openGate("payment") };
    if (draftInvoice) return { label: t.deal.continueInvoice, href: `/app/deals/${p.deal.id}/invoice` };
    if (allApproved || shown?.key === "invoice_raised") return { label: t.deal.createInvoice, href: `/app/deals/${p.deal.id}/invoice` };
    if (shown?.key === "awaiting_script" && !sentContract) return { label: t.deal.sendContract, href: `/app/deals/${p.deal.id}/contract` };
    if (next) return { label: next.key === "payment_received" ? t.deal.markPaid : t.pipeline.moveTo(stageName(t.stages, next)), onClick: advance };
    return null;
  })();

  const wa = `https://wa.me/${p.brand.phone ? `91${p.brand.phone}` : ""}?text=${encodeURIComponent(t.deal.msgText(p.brand.name))}`;
  // built on click: it needs location.origin, which doesn't exist while the server renders
  const remind = (i: InvoiceRow) => `https://wa.me/${p.brand.phone ? `91${p.brand.phone}` : ""}?text=${encodeURIComponent(t.invoice.remindText(p.brand.name, i.number ?? "", formatPaise(Number(i.total_paise) - Number(i.tds_paise) - i.paid_paise), `${location.origin}/i/${i.share_token}`))}`;

  return (
    <div className="lg:grid lg:grid-cols-[1fr_22rem] lg:gap-8">
      <div className="min-w-0 space-y-6">
        <Link href="/app" className="inline-flex min-h-11 items-center font-semibold text-ink-soft">← {t.tabs.pipeline}</Link>

        {/* header */}
        <section className={card}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Link href={`/app/brands/${p.brand.id}`} className="block min-h-11 truncate font-display text-3xl font-extrabold">{p.brand.name}</Link>
              {p.deal.title && <p className="truncate text-ink-soft">{p.deal.title}</p>}
            </div>
            <p className="shrink-0 font-display text-2xl font-extrabold">{formatPaise(Number(p.deal.value_paise))}</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {shown && <Chip tone="dark">{stageName(t.stages, shown)}</Chip>}
            {p.deal.status !== "active" && <Chip tone="warn">{t.deal.status[p.deal.status as "archived" | "cancelled"]}</Chip>}
            {p.deliverables.length > 0 && <Chip tone="good">{t.pipeline.approved(p.deliverables.filter((d) => d.stage_id && byId.get(d.stage_id)!.position >= (work[work.length - 1]?.position ?? Infinity)).length, p.deliverables.length)}</Chip>}
          </div>
          {primary && (
            <div className="mt-4">
              {"href" in primary && primary.href ? <Link href={primary.href} className={`${btnPrimary} w-full`}>{primary.label}</Link> : <button disabled={busy} onClick={primary.onClick} className={`${btnPrimary} w-full`}>{busy ? t.common.saving : primary.label}</button>}
            </div>
          )}
          {p.undoable && <button disabled={pending} onClick={() => run(() => undoPaid(p.deal.id))} className={`${btnLight} mt-3 w-full`}>{t.deal.undoPaid}</button>}
          <Notice>{moveError ?? error}</Notice>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={wa} target="_blank" rel="noopener" className={`${btnLight} min-h-11 text-sm`}>💬 {t.deal.messageBrand}</a>
            <button onClick={() => setShowBrand(!showBrand)} aria-expanded={showBrand} className={`${btnLight} min-h-11 text-sm`}>{t.deal.brandContact}</button>
          </div>
          {showBrand && <div className="mt-4 border-t border-line pt-4"><BrandForm brand={p.brand} /></div>}
        </section>

        {/* deliverables */}
        <section aria-labelledby="dl-h">
          <h2 id="dl-h" className="mb-3 font-display text-xl font-extrabold">{t.deal.deliverables}</h2>
          {p.deliverables.length === 0 && <p className="mb-3 text-ink-soft">{t.deal.noDeliverables}</p>}
          <div className="space-y-3">
            {p.deliverables.map((d) => <DeliverableCard key={d.id} d={d} stages={p.stages} blocks={p.blocks ?? []} onGate={(kind, toId) => openGate(kind, toId, d.id)} disabled={!active} />)}
          </div>
          {active && <AddDeliverable dealId={p.deal.id} />}
        </section>

        {/* timeline */}
        <section aria-labelledby="tl-h">
          <h2 id="tl-h" className="mb-3 font-display text-xl font-extrabold">{t.deal.timeline}</h2>
          <ol className="space-y-3 border-l-2 border-line pl-4">
            {p.events.map((e) => (
              <li key={e.id} className="relative">
                <span className="absolute top-1.5 -left-[1.4rem] size-2.5 rounded-full bg-coral" aria-hidden />
                <p className="font-semibold">
                  {label(e.to_stage_id)}
                  {e.deliverable_id && <span className="font-normal text-ink-soft"> · {(() => { const i = p.deliverables.findIndex((d) => d.id === e.deliverable_id); return i >= 0 ? p.deliverables[i].title || `${t.deliverableTypes[p.deliverables[i].type as (typeof TYPES)[number]]} ${i + 1}` : t.deal.deliverableGone; })()}</span>}
                  {e.skipped_gate && !e.gate_resolved_at && <span className="ml-2"><Chip tone="warn">⚠ {t.pipeline.missing}</Chip></span>}
                </p>
                <p className="text-xs text-ink-soft">{fmtTime(e.at, locale)}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <aside className="mt-6 min-w-0 space-y-6 lg:mt-0">
        {/* documents */}
        <section className={card} aria-labelledby="doc-h">
          <h2 id="doc-h" className="mb-3 font-display text-xl font-extrabold">{t.deal.documents}</h2>
          <div className="space-y-3">
            <div>
              <p className="mb-1 text-sm font-bold">{t.contract.title}</p>
              {p.contracts.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-2 py-1">
                  <Chip tone={c.status === "draft" ? "plain" : "good"}>{t.contract.status[c.status as "draft" | "sent" | "viewed" | "accepted"]}</Chip>
                  <span className="flex gap-3 text-sm font-semibold">
                    <a href={`/api/pdf/contract/${c.share_token}`} target="_blank" rel="noopener" className="min-h-11 content-center underline">PDF</a>
                    <Link href={`/app/deals/${p.deal.id}/contract`} className="min-h-11 content-center underline">{c.status === "draft" ? t.common.edit : t.common.open}</Link>
                  </span>
                </div>
              ))}
              {active && !p.contracts.length && <Link href={`/app/deals/${p.deal.id}/contract`} className={`${btnLight} w-full text-sm`}>{t.deal.makeContract}</Link>}
            </div>
            <div>
              <p className="mb-1 text-sm font-bold">{t.invoice.title}</p>
              {p.invoices.map((i) => {
                const overdue = isOverdue(i, p.today);
                return (
                  <div key={i.id} className="py-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate font-semibold">{i.number ?? t.invoice.draftName}</span>
                      <Chip tone={overdue ? "bad" : i.status === "paid" ? "good" : i.status === "void" ? "plain" : "plain"}>{overdue ? t.pipeline.overdue : t.invoice.status[i.status as keyof typeof t.invoice.status]}</Chip>
                    </div>
                    <p className="text-sm text-ink-soft">{formatPaise(Number(i.total_paise))}{i.paid_paise > 0 && i.status !== "paid" ? ` · ${t.invoice.received(formatPaise(i.paid_paise))}` : ""}{i.due_date ? ` · ${t.pipeline.due} ${fmtDate(i.due_date, locale)}` : ""}</p>
                    <span className="flex flex-wrap gap-x-4 text-sm font-semibold">
                      <Link href={`/app/deals/${p.deal.id}/invoice?id=${i.id}`} className="min-h-11 content-center underline">{i.status === "draft" ? t.common.edit : t.common.open}</Link>
                      {i.status !== "draft" && <a href={`/api/pdf/invoice/${i.share_token}`} target="_blank" rel="noopener" className="min-h-11 content-center underline">PDF</a>}
                      {overdue && <button type="button" onClick={() => window.open(remind(i), "_blank", "noopener")} className="min-h-11 content-center underline">{t.invoice.remind}</button>}
                      {(i.status === "sent" || i.status === "viewed") && <button onClick={() => confirm(t.invoice.voidConfirm) && run(() => voidInvoice(i.id))} className="min-h-11 text-ink-soft underline">{t.invoice.void}</button>}
                    </span>
                  </div>
                );
              })}
              {active && !p.invoices.some((i) => i.status === "draft") && <Link href={`/app/deals/${p.deal.id}/invoice`} className={`${btnLight} mt-1 w-full text-sm`}>{t.deal.createInvoice}</Link>}
            </div>
          </div>
        </section>

        {/* deal details and notes */}
        <section className={`${card} space-y-4`} aria-labelledby="det-h">
          <h2 id="det-h" className="font-display text-xl font-extrabold">{t.deal.details}</h2>
          <Field label={t.deal.titleLabel} value={p.deal.title ?? ""} onCommit={(v) => run(() => updateDeal(p.deal.id, { title: v }))} placeholder={t.deal.titleHint} />
          <Field label={t.deal.amount} value={groupDigits(String(Math.round(Number(p.deal.value_paise) / 100)))} onCommit={(v) => run(() => updateDeal(p.deal.id, { amount: v }))} inputMode="numeric" />
          <Field label={t.deal.terms} value={String(p.deal.payment_terms_days)} onCommit={(v) => run(() => updateDeal(p.deal.id, { paymentTermsDays: Number(v) || 0 }))} inputMode="numeric" hint={t.deal.termsHint} />
          <Field label={t.deal.notes} value={p.deal.notes ?? ""} onCommit={(v) => run(() => updateDeal(p.deal.id, { notes: v }))} multiline />
          {active && <button onClick={() => confirm(t.deal.cancelConfirm) && run(() => cancelDeal(p.deal.id), () => router.push("/app"))} className="min-h-11 text-sm font-semibold text-late">{t.deal.cancel}</button>}
        </section>
      </aside>

      <GateSheet gate={gate} onClose={(moved) => { setGate(null); if (moved) router.refresh(); }} />
    </div>
  );
}

function AddDeliverable({ dealId }: { dealId: string }) {
  const { addDeliverables } = useActions();
  const { t } = useT();
  const { run, pending, error } = useRun();
  return (
    <div className="mt-3">
      <p className="mb-2 text-sm font-bold">{t.deal.addDeliverable}</p>
      <div className="flex flex-wrap gap-2">
        {TYPES.map((k) => (
          <button key={k} disabled={pending} onClick={() => run(() => addDeliverables(dealId, [k]))} className={`${btnLight} min-h-11 px-4 text-sm`}>+ {t.deliverableTypes[k]}</button>
        ))}
      </div>
      <Notice>{error}</Notice>
    </div>
  );
}

function DeliverableCard({ d, stages, blocks, onGate, disabled }: { d: Deliverable; stages: StageRow[]; blocks: Block[]; onGate: (kind: NonNullable<Gate["kind"]>, toId?: string) => void; disabled: boolean }) {
  const { deleteDeliverable, moveDeliverable, requestRevision, updateDeliverable } = useActions();
  const { t, locale } = useT();
  const router = useRouter();
  const { run, pending, error } = useRun();
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const clash = [d.shoot_date, d.due_date].map((x) => x && blocks.find((b) => b.date === x)).find(Boolean);
  const logRevision = () => run(() => requestRevision(d.id, note), () => { setAsking(false); setNote(""); });
  const { work } = sequence(stages);
  const cur = stages.find((s) => s.id === d.stage_id);
  const next = work.find((s) => !cur || s.position > cur.position);
  const save = (patch: DeliverablePatch) => run(() => updateDeliverable(d.id, patch));

  const advance = async () => {
    const r = await moveDeliverable(d.id).catch(() => null);
    if (!r) return;
    if (r.ok) router.refresh();
    else if (r.needs) onGate(r.needs, r.toId);
  };

  return (
    <article className={card}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-bold">{d.title || t.deliverableTypes[d.type as (typeof TYPES)[number]]}</p>
          <p className="text-sm text-ink-soft">
            {cur ? stageName(t.stages, cur) : t.deal.notStarted}
            {d.due_date && ` · ${t.pipeline.due} ${fmtDate(d.due_date, locale)}`}
            {d.revision_count > 0 && ` · ${t.deal.revisions(d.revision_count)}`}
          </p>
        </div>
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="min-h-11 shrink-0 rounded-full bg-ink/5 px-4 text-sm font-semibold">{open ? t.common.close : t.common.edit}</button>
      </div>

      {!disabled && (
        <div className="mt-3 flex flex-wrap gap-2">
          {next && <button disabled={pending} onClick={advance} className={`${btnDark} min-h-11 text-sm`}>{t.pipeline.moveTo(stageName(t.stages, next))} →</button>}
          {cur?.key === "draft" && !asking && <button disabled={pending} onClick={() => setAsking(true)} className={`${btnLight} min-h-11 text-sm`}>{t.deal.revision}</button>}
        </div>
      )}

      {asking && (
        <div className="mt-3 rounded-2xl bg-ink/5 p-3">
          <label htmlFor={`rev-${d.id}`} className="mb-1.5 block text-sm font-bold">{t.deal.revisionAsk}</label>
          <textarea id={`rev-${d.id}`} rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} className={`${input} py-3 font-normal`} />
          <p className="mt-1 text-xs text-ink-soft">{t.deal.revisionHint}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button disabled={pending} onClick={logRevision} className={`${btnDark} min-h-11 text-sm`}>{pending ? t.common.saving : t.deal.revisionSave}</button>
            <button onClick={() => { setAsking(false); setNote(""); }} className="min-h-11 px-3 text-sm font-semibold text-ink-soft">{t.common.close}</button>
          </div>
        </div>
      )}

      {clash && <p role="status" className="mt-3 rounded-2xl bg-accent-soft px-3 py-2 text-sm text-ink">{t.deal.blockedOn(fmtDate(clash.date, locale), clash.note ?? "")}</p>}

      {!!d.revisions?.length && (
        <details className="mt-3 text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">{t.deal.revisionLog} ({d.revisions.length})</summary>
          <ol className="space-y-2 border-l-2 border-line pl-3">
            {d.revisions.map((r) => (
              <li key={r.id}><p>{r.note}</p><p className="text-xs text-ink-soft">{fmtDate(toIso(r.created_at), locale)}</p></li>
            ))}
          </ol>
        </details>
      )}

      {open && (
        <div className="mt-4 space-y-4 border-t border-line pt-4">
          <Field label={t.deal.titleLabel} value={d.title ?? ""} onCommit={(v) => save({ title: v })} />
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t.deal.type}>
            {TYPES.map((k) => <button key={k} role="radio" aria-checked={d.type === k} onClick={() => save({ type: k })} className={`min-h-11 rounded-full px-4 text-sm font-semibold ${d.type === k ? "bg-ink text-cream" : "bg-ink/5"}`}>{t.deliverableTypes[k]}</button>)}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.deal.shootDate} type="date" value={d.shoot_date ?? ""} onCommit={(v) => save({ shoot_date: v || null })} />
            <Field label={t.deal.dueDate} type="date" value={d.due_date ?? ""} onCommit={(v) => save({ due_date: v || null })} />
          </div>
          <Field label={t.deal.script} value={d.script_url ?? d.script_text ?? ""} multiline onCommit={(v) => save(/^https?:\/\//i.test(v.trim()) ? { script_url: v, script_text: "" } : { script_text: v, script_url: "" })} />
          <Field label={t.deal.raw} value={d.raw_url ?? ""} type="url" inputMode="url" placeholder="https://" onCommit={(v) => save({ raw_url: v })} />
          <Field label={t.deal.draft} value={d.draft_url ?? ""} type="url" inputMode="url" placeholder="https://" onCommit={(v) => save({ draft_url: v })} />
          <Field label={t.deal.post} value={d.post_url ?? ""} type="url" inputMode="url" placeholder="https://" onCommit={(v) => save({ post_url: v })} />
          <button onClick={() => confirm(t.deal.removeConfirm) && run(() => deleteDeliverable(d.id))} className="min-h-11 text-sm font-semibold text-late">{t.common.remove}</button>
        </div>
      )}
      <Notice>{error}</Notice>
    </article>
  );
}
