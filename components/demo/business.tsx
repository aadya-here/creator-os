"use client";

import { fmtDate } from "@/lib/app/dates";
import { formatPaise } from "@/lib/app/money";
import type { Plan } from "@/lib/app/plans";
import { approvals, bizCreators, bizInvoices, campaigns, type BizInvoice, type Campaign } from "@/lib/demo/teams";
import { Providers } from "../landing/providers";
import { Chip, PageTitle, btnLight, btnPrimary, card, useT } from "../ui";
import { DemoFrame, useDemoAsk } from "./demo-frame";
import { ICONS, RoleShell } from "./role-shell";

export const BUSINESS_BASE = "/demo/business";

export function BusinessDemo({ plan, children }: { plan: Plan; children: React.ReactNode }) {
  return (
    <Providers defaultLang="en">
      <DemoFrame role="business" base={BUSINESS_BASE} routes={[/^\/$/]}>
        <BusinessShell plan={plan}>{children}</BusinessShell>
      </DemoFrame>
    </Providers>
  );
}

function BusinessShell({ plan, children }: { plan: Plan; children: React.ReactNode }) {
  const { t } = useT();
  const nav = [
    { href: BUSINESS_BASE, label: t.team.nav.overview, icon: ICONS.overview },
    { href: `${BUSINESS_BASE}/invoices`, label: t.team.nav.invoices, icon: ICONS.invoices },
    { href: `${BUSINESS_BASE}/creators`, label: t.team.nav.creators, icon: ICONS.creators },
  ];
  return <RoleShell nav={nav} plan={plan} title={t.team.business.name} sub={t.team.business.sub}>{children}</RoleShell>;
}

const initials = (name: string) => name.split(" ").map((w) => w[0]).join("").slice(0, 2);
const Avatar = ({ name }: { name: string }) => (
  <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-bold">{initials(name)}</span>
);
const invTone = (i: BizInvoice) => (i.status === "paid" ? "good" : i.status === "late" ? "bad" : "plain") as "good" | "bad" | "plain";

export function BusinessOverview() {
  const { t, locale } = useT();
  const b = t.team.business;
  const ask = useDemoAsk();
  const list = campaigns();
  const open = bizInvoices().filter((i) => i.status !== "paid");
  const spent = list.reduce((n, c) => n + c.spentPaise, 0);
  const live = list.reduce((n, c) => n + c.live, 0);
  const stats = [
    { label: b.spent, value: formatPaise(spent), strong: true },
    { label: b.live, value: String(live) },
    { label: b.approvals, value: String(approvals().length) },
    { label: b.toPay, value: formatPaise(open.reduce((n, i) => n + i.amountPaise - i.tdsPaise, 0)), bad: open.some((i) => i.status === "late") },
  ];
  return (
    <>
      <PageTitle aside={<div className="hidden sm:block"><button onClick={ask} className={btnPrimary}>{b.newCampaign}</button></div>}>{t.team.nav.overview}</PageTitle>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((x) => (
          <div key={x.label} data-theme={x.strong ? "light" : undefined} className={x.strong ? "rounded-3xl bg-ink p-4 text-cream lg:p-5" : card}>
            <p className={`text-sm ${x.strong ? "text-cream/70" : "text-ink-soft"}`}>{x.label}</p>
            <p className={`mt-1 font-display text-2xl font-extrabold ${x.bad ? "text-late" : ""}`}>{x.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_24rem]">
        <section aria-labelledby="camp">
          <h2 id="camp" className="mb-3 font-display text-xl font-extrabold">{b.campaigns}</h2>
          <ul className="space-y-3">
            {list.map((c) => <CampaignCard key={c.id} c={c} />)}
          </ul>
          <button onClick={ask} className={`${btnPrimary} mt-3 w-full sm:hidden`}>{b.newCampaign}</button>
        </section>

        <section aria-labelledby="appr">
          <h2 id="appr" className="mb-3 font-display text-xl font-extrabold">{b.approvals}</h2>
          <ul className="space-y-3">
            {approvals().map((d) => (
              <li key={d.id} className={card}>
                <div className="flex items-center gap-3">
                  <Avatar name={d.creator} />
                  <div className="min-w-0"><p className="font-bold">{d.what}</p><p className="truncate text-xs text-ink-soft">{d.creator} {d.handle} · {d.campaign}</p></div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2"><Chip tone="warn">{b.due(fmtDate(d.due, locale))}</Chip><Chip>{b.round(d.round)}</Chip></div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button onClick={ask} className={`${btnPrimary} px-3 text-sm whitespace-nowrap`}>{b.approve}</button>
                  <button onClick={ask} className={`${btnLight} px-3 text-sm whitespace-nowrap`}>{b.changes}</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

function CampaignCard({ c }: { c: Campaign }) {
  const { t, locale } = useT();
  const b = t.team.business;
  const pct = c.budgetPaise ? Math.min(100, Math.round((c.spentPaise / c.budgetPaise) * 100)) : 0;
  const tone = c.status === "live" ? "good" : c.status === "planning" ? "warn" : "plain";
  return (
    <li className={card}>
      <div className="flex items-start justify-between gap-3">
        <div><p className="font-display text-lg font-extrabold">{c.name}</p><p className="text-sm text-ink-soft">{b.creators(c.creators)} · {b.posts(c.live, c.total)}</p></div>
        <Chip tone={tone}>{b.status[c.status]}</Chip>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-ink/10" role="meter" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={b.budget(formatPaise(c.spentPaise), formatPaise(c.budgetPaise))}>
        <div className="h-full origin-left rounded-full bg-accent" style={{ transform: `scaleX(${pct / 100})` }} />
      </div>
      <div className="mt-2 flex justify-between text-xs text-ink-soft">
        <span>{b.budget(formatPaise(c.spentPaise), formatPaise(c.budgetPaise))}</span>
        <span>{c.status === "done" ? b.ended(fmtDate(c.ends, locale)) : b.ends(fmtDate(c.ends, locale))}</span>
      </div>
    </li>
  );
}

export function BusinessInvoices() {
  const { t, locale } = useT();
  const b = t.team.business;
  const ask = useDemoAsk();
  return (
    <>
      <PageTitle>{b.allInvoices}</PageTitle>
      <ul className="space-y-3">
        {bizInvoices().map((i) => (
          <li key={i.id} className={`${card} flex flex-wrap items-center gap-x-6 gap-y-3`}>
            <div className="flex min-w-48 flex-1 items-center gap-3">
              <Avatar name={i.creator} />
              <div><p className="font-bold">{i.creator}</p><p className="text-xs text-ink-soft">{i.number} · {b.due(fmtDate(i.due, locale))}</p></div>
            </div>
            <div className="text-right">
              <p className="font-display text-lg font-extrabold">{formatPaise(i.amountPaise - i.tdsPaise)}</p>
              <p className="text-xs text-ink-soft">{b.payNote(formatPaise(i.tdsPaise))}</p>
            </div>
            <div className="flex items-center gap-2">
              <Chip tone={invTone(i)}>{b.invStatus[i.status]}</Chip>
              {i.status !== "paid" && <button onClick={ask} className={`${btnPrimary} min-h-11`}>{b.pay}</button>}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

export function BusinessCreators() {
  const { t } = useT();
  const b = t.team.business;
  const ask = useDemoAsk();
  return (
    <>
      <PageTitle aside={<button onClick={ask} className={btnLight}>{b.invite}</button>}>{b.creatorsTitle}</PageTitle>
      <ul className="grid gap-3 sm:grid-cols-2">
        {bizCreators().map((c) => (
          <li key={c.id} className={card}>
            <div className="flex items-center gap-3">
              <Avatar name={c.name} />
              <div className="min-w-0"><p className="font-bold">{c.name} <span className="font-normal text-ink-soft">{c.handle}</span></p><p className="text-xs text-ink-soft">{c.niche} · {c.followers}</p></div>
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
              <div><dt className="text-ink-soft">{t.team.nav.campaigns}</dt><dd className="font-semibold">{b.deals(c.deals)}</dd></div>
              <div><dt className="text-ink-soft">{b.onTime}</dt><dd className="font-semibold">{c.onTime}</dd></div>
              <div><dt className="text-ink-soft">{b.rate}</dt><dd className="font-semibold">{c.rate}</dd></div>
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
