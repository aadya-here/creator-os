"use client";

import { LayoutGroup, m, useInView, useSpring, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { formatINR, formatShortINR } from "./copy";
import { Eyebrow, H2 } from "./creator";
import { useLang } from "./providers";
import { Reveal } from "./reveal";

/** Number that springs to its new value; renders a MotionValue so it never re-renders React per frame. */
export function SpringNumber({ value }: { value: number }) {
  const mv = useSpring(value, { stiffness: 90, damping: 20 });
  const text = useTransform(mv, (v) => formatINR(v));
  useEffect(() => {
    mv.set(value);
  }, [mv, value]);
  return <m.span>{text}</m.span>;
}

type Deal = { id: number; who: string; color: string; amount: number; col: number };
const START: Deal[] = [
  { id: 1, who: "R", color: "bg-rani", amount: 45000, col: 0 },
  { id: 2, who: "A", color: "bg-marigold", amount: 125000, col: 1 },
  { id: 3, who: "S", color: "bg-indigo", amount: 22000, col: 0 },
  { id: 4, who: "M", color: "bg-coral", amount: 39500, col: 2 },
  { id: 5, who: "K", color: "bg-mint", amount: 18500, col: 1 },
];
const RATE = 0.15;

/** Roster pipeline that plays by itself while on screen: deals hop column to column, commission ticks up. */
function RosterBoard() {
  const { t } = useLang();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const [deals, setDeals] = useState(START);
  const [turn, setTurn] = useState(0);
  const last = t.agency.columns.length - 1;
  const commission = 48600 + deals.filter((d) => d.col === last).reduce((s, d) => s + d.amount * RATE, 0);

  useEffect(() => {
    if (!inView) return;
    const id = setTimeout(() => {
      setDeals((ds) => {
        if (ds.every((d) => d.col === last)) return START;
        // advance the next deal (round robin) that isn't paid yet
        for (let k = 0; k < ds.length; k++) {
          const i = (turn + k) % ds.length;
          if (ds[i].col < last) return ds.map((d, j) => (j === i ? { ...d, col: d.col + 1 } : d));
        }
        return ds;
      });
      setTurn((v) => v + 1);
    }, 1100);
    return () => clearTimeout(id);
  }, [inView, turn, last]);

  return (
    <div ref={ref} className="rounded-[1.75rem] border border-white/10 bg-white/5 p-3 sm:p-4">
      <div className="mb-3 flex items-end justify-between px-1">
        <div>
          <p className="text-xs text-cream/60">{t.agency.commission}</p>
          <p className="font-display text-3xl font-extrabold text-marigold">
            <SpringNumber value={commission} />
          </p>
        </div>
        <div className="flex -space-x-2">
          {START.map((d) => (
            <span key={d.id} className={`grid size-8 place-items-center rounded-full border-2 border-ink text-xs font-bold text-white ${d.color}`}>
              {d.who}
            </span>
          ))}
        </div>
      </div>
      <LayoutGroup>
        <div className="grid grid-cols-4 gap-1.5">
          {t.agency.columns.map((c, ci) => (
            <div key={c} className="min-h-[210px] rounded-xl bg-white/5 p-1.5">
              <p className={`truncate px-0.5 text-[10px] font-bold ${ci === last ? "text-mint" : "text-cream/70"}`}>{c}</p>
              {deals
                .filter((d) => d.col === ci)
                .map((d) => (
                  <m.div
                    key={d.id}
                    layoutId={`roster-${d.id}`}
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    className={`mt-1.5 rounded-lg p-1.5 ${ci === last ? "bg-mint text-ink" : "bg-paper text-ink"}`}
                  >
                    <span className={`block size-2 rounded-full ${d.color}`} />
                    <span className="mt-0.5 block text-[10px] leading-none font-bold whitespace-nowrap">{formatShortINR(d.amount)}</span>
                  </m.div>
                ))}
            </div>
          ))}
        </div>
      </LayoutGroup>
    </div>
  );
}

export function AgencyHero() {
  const { t } = useLang();
  const a = t.agency;
  return (
    <section className="px-3 pt-6">
      <div data-theme="light" className="relative mx-auto max-w-6xl overflow-hidden rounded-[2.25rem] bg-ink px-5 py-14 text-cream md:px-14 md:py-20">
        <div
          aria-hidden
          className="absolute inset-0"
          style={{ background: "radial-gradient(50% 50% at 90% 10%, rgba(59,43,214,0.45), transparent 70%), radial-gradient(40% 40% at 0% 100%, rgba(255,90,54,0.25), transparent 70%)" }}
        />
        <div className="relative grid items-center gap-10 md:grid-cols-2">
          <Reveal>
            <Eyebrow className="text-marigold">{a.eyebrow}</Eyebrow>
            <H2>{a.title}</H2>
            <p className="mt-4 text-lg leading-relaxed text-cream/70">{a.sub}</p>
          </Reveal>
          <Reveal delay={0.1}>
            <RosterBoard />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export function AgencyFeatures() {
  const { t } = useLang();
  const a = t.agency;
  return (
    <section className="px-5 py-20 md:py-24">
      <div className="mx-auto grid max-w-6xl gap-3 md:grid-cols-2 md:gap-4">
        {a.features.map((f, i) => (
          <m.div
            key={f.title}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ type: "spring", stiffness: 260, damping: 26, delay: (i % 2) * 0.06 }}
            className="rounded-2xl border border-line bg-paper p-5 md:p-6"
          >
            <p className="font-display text-sm font-bold text-coral">0{i + 1}</p>
            <h3 className="mt-1 font-display text-xl font-bold">{f.title}</h3>
            <p className="mt-1 text-[15px] text-ink-soft">{f.body}</p>
          </m.div>
        ))}
      </div>

      <Reveal className="mx-auto mt-4 max-w-6xl">
        <div className="flex flex-col gap-4 rounded-2xl bg-mint/15 p-5 md:flex-row md:items-center md:p-6">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-mint text-xl text-on-status">🛡</span>
          <div>
            <h3 className="font-display text-xl font-bold">{a.trust.title}</h3>
            <p className="mt-1 text-[15px] text-ink-soft">{a.trust.body}</p>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

export function AgencyPricing() {
  const { t } = useLang();
  const p = t.agency.pricing;
  const [n, setN] = useState(12);
  const total = 2000 + 299 * n;
  return (
    <section id="pricing" className="scroll-mt-20 px-5 pb-20 md:pb-28">
      <Reveal className="mx-auto max-w-3xl text-center">
        <Eyebrow>{p.eyebrow}</Eyebrow>
        <H2>{p.title}</H2>
        <p className="mt-3 text-ink-soft">{p.note}</p>
      </Reveal>
      <Reveal delay={0.08} className="mx-auto mt-10 max-w-xl">
        <div className="rounded-[1.75rem] border border-line bg-paper p-6">
          <div className="flex items-baseline justify-between">
            <label htmlFor="roster" className="font-semibold">
              {p.slider}
            </label>
            <m.span key={n} initial={{ scale: 1.3 }} animate={{ scale: 1 }} className="font-display text-2xl font-extrabold">
              {n}
            </m.span>
          </div>
          <input
            id="roster"
            type="range"
            min={1}
            max={30}
            value={n}
            onChange={(e) => setN(Number(e.target.value))}
            className="mt-4 h-11 w-full cursor-pointer accent-coral"
          />
          <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4">
            <span className="text-ink-soft">{p.total}</span>
            <span>
              <span className="font-display text-3xl font-extrabold">
                <SpringNumber value={total} />
              </span>
              <span className="text-ink-soft">{p.perMonth}</span>
            </span>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
