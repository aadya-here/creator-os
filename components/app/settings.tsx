"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { addStage, deleteAccount, moveStage, renameStage, restoreStages, savePortfolio, setPref, setStageHidden, deleteStage, subscribePush, unsubscribePush, uploadLogo, saveBusiness, type Business } from "@/app/app/_actions/settings";
import { REQUIRED_KEYS, stageName, type StageRow } from "@/lib/app/stages";
import { btnLight, btnPrimary, card, Field, input, Notice, PageTitle, useRun, useT } from "../ui";

export type SettingsData = {
  business: Business; logo: string | null; stages: StageRow[];
  prefs: { digest: boolean; deadline: boolean; overdue: boolean };
  portfolio: { is_public: boolean; slug: string; show_brand_names: boolean; show_rates: boolean; show_post_links: boolean };
  vapid: string | null;
};

const Section = ({ id, title, children }: { id: string; title: string; children: React.ReactNode }) => (
  <section aria-labelledby={id} className={`${card} space-y-4`}><h2 id={id} className="font-display text-xl font-extrabold">{title}</h2>{children}</section>
);
const Toggle = ({ label, on, onChange, disabled }: { label: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) => (
  <label className="flex min-h-11 items-center justify-between gap-3 font-semibold">{label}<input type="checkbox" disabled={disabled} checked={on} onChange={(e) => onChange(e.target.checked)} className="size-6 accent-coral" /></label>
);

export function Settings({ d }: { d: SettingsData }) {
  const { t } = useT();
  return (
    <>
      <PageTitle>{t.nav.settings}</PageTitle>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6"><BusinessForm d={d} /><Reminders d={d} /><PortfolioForm d={d} /></div>
        <div className="space-y-6"><StageEditor stages={d.stages} /><Account /></div>
      </div>
    </>
  );
}

function BusinessForm({ d }: { d: SettingsData }) {
  const { t } = useT();
  const { run, pending, error } = useRun();
  const [b, setB] = useState(d.business);
  const [saved, setSaved] = useState(false);
  const set = (k: keyof Business) => (v: string) => { setB({ ...b, [k]: v }); setSaved(false); };
  const k = t.settings;
  return (
    <Section id="biz" title={k.business}>
      <p className="text-sm text-ink-soft">{k.businessNote}</p>
      <Field label={k.legalName} value={b.legal_name} onCommit={set("legal_name")} />
      <Field label={k.address} value={b.address} multiline onCommit={set("address")} />
      <Field label="GSTIN" value={b.gstin} onCommit={set("gstin")} hint={k.gstinHint} />
      <Field label="PAN (last 4)" value={b.pan_last4} onCommit={set("pan_last4")} />
      <Field label="UPI ID" value={b.upi_id} onCommit={set("upi_id")} placeholder="name@upi" />
      <Field label={k.bankName} value={b.bank_name} onCommit={set("bank_name")} />
      <Field label={k.bankAccount} value={b.bank_account} inputMode="numeric" onCommit={set("bank_account")} />
      <Field label="IFSC" value={b.bank_ifsc} onCommit={set("bank_ifsc")} />
      <div>
        <p className="mb-1.5 text-sm font-bold">{k.logo}</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {d.logo && <img src={d.logo} alt="" className="mb-2 h-12 w-auto" />}
        <input type="file" accept="image/png,image/jpeg" aria-label={k.logo} className="block min-h-11 text-sm" onChange={(e) => { const f = e.target.files?.[0]; if (f) { const fd = new FormData(); fd.set("logo", f); run(() => uploadLogo(fd)); } }} />
        <p className="mt-1 text-xs text-ink-soft">{k.logoHint}</p>
      </div>
      <Notice>{error}</Notice>
      <button disabled={pending} onClick={() => run(() => saveBusiness(b), () => setSaved(true))} className={`${btnPrimary} w-full`}>{saved ? `✓ ${t.contract.saved}` : t.common.save}</button>
    </Section>
  );
}

function Reminders({ d }: { d: SettingsData }) {
  const { t } = useT();
  const { run, error } = useRun();
  const [prefs, setPrefs] = useState(d.prefs);
  const base = useSyncExternalStore(() => () => {}, () => (typeof Notification === "undefined" || !d.vapid ? "unsupported" : Notification.permission === "denied" ? "blocked" : "ok"), () => "ok");
  const [override, setPush] = useState<"on" | "off" | "blocked" | "unsupported" | null>(null);
  const push = override ?? base;
  const k = t.settings;

  async function enable() {
    try {
      const reg = await navigator.serviceWorker.ready;
      if ((await Notification.requestPermission()) !== "granted") return setPush("blocked");
      const key = Uint8Array.from(atob(d.vapid!.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
      const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
      await subscribePush(j);
      setPush("on");
    } catch { setPush("unsupported"); }
  }
  async function disable() {
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (sub) { await unsubscribePush(sub.endpoint); await sub.unsubscribe(); }
    setPush("off");
  }
  const toggle = (name: keyof typeof prefs) => (on: boolean) => { setPrefs({ ...prefs, [name]: on }); run(() => setPref(name, on)); };

  return (
    <Section id="rem" title={k.reminders}>
      <p className="text-sm text-ink-soft">{k.remindersNote}</p>
      <Toggle label={k.digest} on={prefs.digest} onChange={toggle("digest")} />
      <Toggle label={k.deadline} on={prefs.deadline} onChange={toggle("deadline")} />
      <Toggle label={k.overdueNudge} on={prefs.overdue} onChange={toggle("overdue")} />
      {push === "unsupported" ? <p className="text-sm text-ink-soft">{k.pushUnsupported}</p> : push === "blocked" ? <p className="text-sm text-ink-soft">{k.pushBlocked}</p> : push === "on" ? <button onClick={disable} className={`${btnLight} w-full`}>{k.pushOff}</button> : <button onClick={enable} className={`${btnLight} w-full`}>{k.pushOn}</button>}
      <Notice>{error}</Notice>
    </Section>
  );
}

function PortfolioForm({ d }: { d: SettingsData }) {
  const { t } = useT();
  const { run, pending, error } = useRun();
  const [p, setP] = useState(d.portfolio);
  const [saved, setSaved] = useState(false);
  const k = t.settings;
  const ch = (patch: Partial<typeof p>) => { setP({ ...p, ...patch }); setSaved(false); };
  return (
    <Section id="port" title={k.portfolio}>
      <p className="text-sm text-ink-soft">{k.portfolioNote}</p>
      <Toggle label={k.portfolioPublic} on={p.is_public} onChange={(v) => ch({ is_public: v })} />
      <div>
        <label htmlFor="slug" className="mb-1.5 block text-sm font-bold">{k.slug}</label>
        <div className="flex items-center gap-2"><span className="font-bold text-ink-soft">kolabo.in/@</span><input id="slug" value={p.slug} onChange={(e) => ch({ slug: e.target.value.toLowerCase() })} className={input} /></div>
      </div>
      <Toggle label={k.showBrands} on={p.show_brand_names} onChange={(v) => ch({ show_brand_names: v })} />
      <Toggle label={k.showRates} on={p.show_rates} onChange={(v) => ch({ show_rates: v })} />
      <Toggle label={k.showPosts} on={p.show_post_links} onChange={(v) => ch({ show_post_links: v })} />
      <Notice>{error}</Notice>
      <button disabled={pending} onClick={() => run(() => savePortfolio(p), () => setSaved(true))} className={`${btnPrimary} w-full`}>{saved ? `✓ ${t.contract.saved}` : t.common.save}</button>
      {d.portfolio.is_public && d.portfolio.slug && <Link href={`/p/${d.portfolio.slug}`} target="_blank" className="block min-h-11 content-center text-sm font-bold underline">{k.viewPortfolio}</Link>}
    </Section>
  );
}

function StageEditor({ stages }: { stages: StageRow[] }) {
  const { t } = useT();
  const { run, error } = useRun();
  const [name, setName] = useState("");
  const [group, setGroup] = useState<"pre" | "work" | "post">("work");
  const k = t.settings;
  return (
    <Section id="stg" title={k.stages}>
      <p className="text-sm text-ink-soft">{k.stagesNote}</p>
      <ul className="space-y-2">
        {[...stages].sort((a, b) => a.position - b.position).map((s) => (
          <li key={s.id} className={`rounded-2xl border border-line p-2 ${s.is_hidden ? "opacity-50" : ""}`}>
            <div className="flex items-center gap-1">
              <Field label="" value={stageName(t.stages, s)} onCommit={(v) => run(() => renameStage(s.id, v === t.stages[s.key as keyof typeof t.stages] ? "" : v))} />
              <button aria-label={k.up} onClick={() => run(() => moveStage(s.id, -1))} className="size-11 shrink-0 rounded-full bg-ink/5">↑</button>
              <button aria-label={k.down} onClick={() => run(() => moveStage(s.id, 1))} className="size-11 shrink-0 rounded-full bg-ink/5">↓</button>
            </div>
            <div className="flex flex-wrap gap-x-4">
              {!(s.key && REQUIRED_KEYS.includes(s.key)) && <button onClick={() => run(() => setStageHidden(s.id, !s.is_hidden))} className="min-h-11 text-sm font-semibold underline">{s.is_hidden ? k.show : k.hide}</button>}
              {!s.key && <button onClick={() => confirm(k.deleteStageConfirm) && run(() => deleteStage(s.id))} className="min-h-11 text-sm font-semibold text-late">{t.common.remove}</button>}
            </div>
          </li>
        ))}
      </ul>
      <div className="space-y-2">
        <p className="text-sm font-bold">{k.addStage}</p>
        <input aria-label={k.addStage} value={name} onChange={(e) => setName(e.target.value)} className={input} maxLength={40} />
        <div role="radiogroup" aria-label={k.group} className="flex gap-2">{(["pre", "work", "post"] as const).map((g) => <button key={g} role="radio" aria-checked={group === g} onClick={() => setGroup(g)} className={`min-h-11 flex-1 rounded-full text-sm font-semibold ${group === g ? "bg-ink text-cream" : "bg-ink/5"}`}>{k.groups[g]}</button>)}</div>
        <button disabled={!name.trim()} onClick={() => run(() => addStage(name, group), () => setName(""))} className={`${btnLight} w-full`}>{t.common.add}</button>
      </div>
      <button onClick={() => confirm(k.restoreConfirm) && run(() => restoreStages())} className="min-h-11 text-sm font-semibold underline">{k.restore}</button>
      <Notice>{error}</Notice>
    </Section>
  );
}

function Account() {
  const { t } = useT();
  const { run, pending, error } = useRun();
  const [word, setWord] = useState("");
  const k = t.settings;
  return (
    <Section id="acc" title={k.account}>
      <a href="/api/account/export" className={`${btnLight} w-full`}>{k.export}</a>
      <p className="text-sm text-ink-soft">{k.exportNote}</p>
      <div className="border-t border-line pt-4">
        <p className="font-bold text-late">{k.deleteTitle}</p>
        <p className="mb-2 text-sm text-ink-soft">{k.deleteNote}</p>
        <input aria-label={k.deleteTitle} value={word} onChange={(e) => setWord(e.target.value)} placeholder="DELETE" className={input} />
        <Notice>{error}</Notice>
        <button disabled={pending || word.trim().toUpperCase() !== "DELETE"} onClick={() => run(() => deleteAccount(word), () => { window.location.href = "/?deleted=1"; })} className="mt-3 min-h-12 w-full rounded-2xl bg-late font-bold text-on-status disabled:opacity-40">{k.deleteButton}</button>
      </div>
    </Section>
  );
}
