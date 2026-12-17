"use client";

import { fmtDate } from "@/lib/app/dates";
import { formatPaise } from "@/lib/app/money";
import { agencyStats, payouts, roster, type Payout, type RosterCreator } from "@/lib/demo/teams";
import { Providers } from "../landing/providers";
import { Chip, PageTitle, btnLight, btnPrimary, card, useT } from "../ui";
import { DemoFrame, useDemoAsk } from "./demo-frame";
import { ICONS, RoleShell } from "./role-shell";
import type { Plan } from "@/lib/app/plans";

export const AGENCY_BASE = "/demo/agency";
const ROUTES = [/^\/$/];

export function AgencyDemo({ plan, children }: { plan: Plan; children: React.ReactNode }) {
  return (
    <Providers defaultLang="en">
      <DemoFrame role="agency" base={AGENCY_BASE} routes={ROUTES}>
        <AgencyShell plan={plan}>{children}</AgencyShell>
      </DemoFrame>
    </Providers>
  );
}

function AgencyShell({ plan, children }: { plan: Plan; children: React.ReactNode }) {
  const { t } = useT();
  const a = t.team.agency;
  const nav = [
    { href: AGENCY_BASE, label: t.team.nav.roster, icon: ICONS.roster },
    { href: `${AGENCY_BASE}/pipeline`, label: t.team.nav.pipeline, icon: ICONS.pipeline },
    { href: `${AGENCY_BASE}/payouts`, label: t.team.nav.payouts, icon: ICONS.payouts },
  ];
  return <RoleShell nav={nav} plan={plan} title={a.name} sub={a.sub(roster.length)}>{children}</RoleShell>;
}

const initials = (name: string) => name.split(" ").map((w) => w[0]).join("").slice(0, 2);
const Avatar = ({ name }: { name: string }) => (
  <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-bold">{initials(name)}</span>
);

export function AgencyHome() {
  const { t } = useT();
  const a = t.team.agency;
  const ask = useDemoAsk();
  const s = agencyStats();
  const stats = [
    { label: a.commission, value: formatPaise(s.commissionMonth), sub: a.commissionSub(s.paidDeals), strong: true },
    { label: a.inPlay, value: formatPaise(s.inPlay), sub: t.team.agency.sub(roster.length) },
    { label: a.owed, value: formatPaise(s.owedToCreators), sub: t.team.nav.payouts },
    { label: a.needs, value: String(s.overdue + s.lateDrafts), sub: a.needsSub(s.overdue, s.lateDrafts), bad: true },
  ];
  return (
    <>
      <PageTitle aside={<div className="hidden gap-2 sm:flex"><button onClick={ask} className={btnLight}>{a.invite}</button><button onClick={ask} className={btnPrimary}>{a.newDeal}</button></div>}>{a.roster}</PageTitle>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((x) => (
          <div key={x.label} data-theme={x.strong ? "light" : undefined} className={x.strong ? "rounded-3xl bg-ink p-4 text-cream lg:p-5" : card}>
            <p className={`text-sm ${x.strong ? "text-cream/70" : "text-ink-soft"}`}>{x.label}</p>
            <p className={`mt-1 font-display text-2xl font-extrabold ${x.bad ? "text-late" : ""}`}>{x.value}</p>
            <p className={`mt-1 text-xs ${x.strong ? "text-cream/70" : "text-ink-soft"}`}>{x.sub}</p>
          </div>
        ))}
      </div>

      <section aria-label={a.roster} className="mt-6">
        {/* table on wide screens, cards on phones */}
        <div className={`${card} hidden overflow-x-auto lg:block`}>
          <table className="w-full text-left text-sm">
            <thead className="text-ink-soft">
              <tr>{[a.cols.creator, a.cols.deals, a.cols.inPlay, a.cols.cut, a.cols.next].map((h) => <th key={h} className="pb-3 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {roster.map((c) => (
                <tr key={c.id}>
                  <td className="py-3"><div className="flex items-center gap-3"><Avatar name={c.name} /><div><p className="font-bold">{c.name}</p><p className="text-xs text-ink-soft">{c.niche} · {c.language} · {c.followers}</p></div></div></td>
                  <td className="py-3 font-semibold">{c.deals}</td>
                  <td className="py-3 font-semibold">{formatPaise(c.inPlayPaise)}</td>
                  <td className="py-3 font-semibold">{formatPaise(c.cutPaise)}</td>
                  <td className="py-3"><NextUp c={c} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="space-y-3 lg:hidden">
          {roster.map((c) => (
            <li key={c.id} className={card}>
              <div className="flex items-center gap-3">
                <Avatar name={c.name} />
                <div className="min-w-0 flex-1"><p className="font-bold">{c.name}</p><p className="truncate text-xs text-ink-soft">{c.niche} · {c.language} · {c.followers}</p></div>
                <p className="text-right font-display font-extrabold">{formatPaise(c.inPlayPaise)}<span className="block text-xs font-semibold text-ink-soft">{a.cols.cut} {formatPaise(c.cutPaise)}</span></p>
              </div>
              <div className="mt-3"><NextUp c={c} /></div>
            </li>
          ))}
        </ul>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:hidden">
          <button onClick={ask} className={btnLight}>{a.invite}</button>
          <button onClick={ask} className={btnPrimary}>{a.newDeal}</button>
        </div>
      </section>
    </>
  );
}

const NextUp = ({ c }: { c: RosterCreator }) => <Chip tone={c.nextTone}>{c.next}</Chip>;

export function AgencyPayouts() {
  const { t, locale } = useT();
  const a = t.team.agency;
  const ask = useDemoAsk();
  const rows = payouts();
  const tone = (p: Payout) => (p.status === "paid" ? "good" : p.status === "owed" ? "warn" : "plain") as "good" | "warn" | "plain";
  return (
    <>
      <PageTitle aside={<button onClick={ask} className={btnLight}>{a.export}</button>}>{a.payouts}</PageTitle>
      <p className="-mt-4 mb-6 text-ink-soft">{a.payoutsSub}</p>
      <ul className="space-y-3">
        {rows.map((p) => {
          const cut = Math.round((p.grossPaise * p.pct) / 100);
          return (
            <li key={p.id} className={`${card} flex flex-wrap items-center gap-x-6 gap-y-3`}>
              <div className="flex min-w-48 flex-1 items-center gap-3">
                <Avatar name={p.creator} />
                <div><p className="font-bold">{p.creator} · {p.brand}</p><p className="text-xs text-ink-soft">{a.billedBy[p.billedBy]} · {fmtDate(p.date, locale)}</p></div>
              </div>
              <dl className="grid grid-cols-3 gap-4 text-sm">
                <div><dt className="text-ink-soft">{a.gross}</dt><dd className="font-semibold">{formatPaise(p.grossPaise)}</dd></div>
                <div><dt className="text-ink-soft">{a.commissionPct(p.pct)}</dt><dd className="font-semibold">{formatPaise(cut)}</dd></div>
                <div><dt className="text-ink-soft">{a.creatorGets}</dt><dd className="font-semibold">{formatPaise(p.grossPaise - cut)}</dd></div>
              </dl>
              <div className="flex items-center gap-2">
                <Chip tone={tone(p)}>{a.status[p.status]}</Chip>
                {p.status === "owed" && <button onClick={ask} className="min-h-11 rounded-2xl bg-ink/5 px-4 text-sm font-bold">{a.markPaid}</button>}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
