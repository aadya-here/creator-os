"use client";

import { m, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef } from "react";
import { Eyebrow, H2 } from "./creator";
import { WhatsAppIcon } from "./hero";
import { useLang } from "./providers";
import { Reveal } from "./reveal";

const THEMES = [
  { bg: "bg-marigold", text: "text-on-accent", sub: "text-on-accent/70" },
  { bg: "bg-rani", text: "text-on-status", sub: "text-on-status/80" },
  { bg: "bg-indigo", text: "text-on-status", sub: "text-on-status/75" },
  { bg: "bg-coral", text: "text-on-primary", sub: "text-on-primary/85" },
  { bg: "bg-mint", text: "text-on-status", sub: "text-on-status/80" },
  { bg: "bg-ink", text: "text-cream", sub: "text-cream/70" },
];

/**
 * Six features as sticky stacking cards: native CSS sticky + a scroll-linked scale,
 * so it stays smooth on mobile. Each card carries a small illustration of what it does.
 */
export function Features() {
  const { t } = useLang();
  const f = t.features;
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const n = f.items.length;

  return (
    <section className="px-5 pt-20 pb-10 md:pt-28">
      <Reveal className="mx-auto max-w-6xl text-center">
        <Eyebrow>{f.eyebrow}</Eyebrow>
        <H2>{f.title}</H2>
      </Reveal>
      <div ref={ref} className="mx-auto mt-10 max-w-4xl">
        {f.items.map((it, i) => (
          <Card key={it.title} i={i} n={n} progress={scrollYProgress} title={it.title} body={it.body} />
        ))}
      </div>
    </section>
  );
}

function Card({ i, n, progress, title, body }: { i: number; n: number; progress: MotionValue<number>; title: string; body: string }) {
  // Cards underneath shrink slightly as the next one slides over them.
  const scale = useTransform(progress, [i / n, 1], [1, 1 - (n - 1 - i) * 0.035]);
  const th = THEMES[i];
  return (
    <div className="sticky h-[72svh] min-h-[470px] md:h-[68vh]" style={{ top: `calc(5.25rem + ${i * 10}px)` }}>
      <m.article
        style={{ scale }}
        className={`flex h-[calc(100%-2.5rem)] origin-top flex-col overflow-hidden rounded-[2rem] p-6 shadow-[0_-10px_40px_-20px_rgba(23,19,14,0.4)] md:flex-row md:items-center md:gap-10 md:p-12 ${th.bg}`}
      >
        <div className="md:flex-1">
          <p className={`font-display text-sm font-bold ${th.sub}`}>0{i + 1}</p>
          <h3 className={`mt-1 font-display text-3xl leading-tight font-extrabold tracking-tight md:text-4xl ${th.text}`}>{title}</h3>
          <p className={`mt-2 text-base leading-relaxed md:text-lg ${th.sub}`}>{body}</p>
        </div>
        <div className="mt-5 flex flex-1 items-center justify-center md:mt-0">
          <Visual i={i} />
        </div>
      </m.article>
    </div>
  );
}

const pop = {
  initial: { opacity: 0, y: 24, scale: 0.96 },
  whileInView: { opacity: 1, y: 0, scale: 1 },
  viewport: { once: true, amount: 0.5 },
  transition: { type: "spring" as const, stiffness: 240, damping: 24 },
};
const after = (d: number) => ({
  initial: { opacity: 0, y: 10 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.5 },
  transition: { delay: d, type: "spring" as const, stiffness: 260, damping: 24 },
});
const card = "w-full max-w-[310px] rounded-2xl bg-paper p-4 text-ink shadow-[0_20px_40px_-20px_rgba(23,19,14,0.55)]";

function Visual({ i }: { i: number }) {
  const { t } = useLang();
  const u = t.features.ui;

  /* 1 · Pipeline: columns with counts and ₹ totals */
  if (i === 0)
    return (
      <m.div {...pop} className="flex w-full max-w-[330px] gap-2">
        {[
          { s: 2, n: 2, v: "₹40,500" },
          { s: 4, n: 3, v: "₹1,25,000" },
          { s: 6, n: 1, v: "₹45,000" },
        ].map((c, ci) => (
          <div key={ci} className="min-w-0 flex-1 rounded-2xl bg-white/45 p-2">
            <p className="truncate text-[10px] font-bold">
              {t.stages[c.s]} · {c.n}
            </p>
            <p className="text-[10px] font-semibold text-ink/60">{c.v}</p>
            {Array.from({ length: c.n }).map((_, k) => (
              <m.div key={k} {...after(0.15 + ci * 0.1 + k * 0.08)} className="mt-1.5 rounded-lg bg-paper p-2 shadow-sm">
                <div className="flex items-center gap-1.5">
                  <span className={`size-3 rounded ${["bg-rani", "bg-indigo", "bg-coral"][(ci + k) % 3]}`} />
                  <div className="h-1.5 flex-1 rounded bg-ink/15" />
                </div>
                <div className="mt-1.5 h-1.5 w-2/3 rounded bg-ink/10" />
              </m.div>
            ))}
          </div>
        ))}
      </m.div>
    );

  /* 2 · Reminders + calendar: week strip and a push notification */
  if (i === 1)
    return (
      <div className="w-full max-w-[310px]">
        <m.div {...pop} className={card}>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold">
            {["M", "T", "W", "T", "F", "S", "S"].map((d, k) => (
              <div key={k}>
                <p className="text-ink-soft">{d}</p>
                <div className={`mt-1 grid aspect-square place-items-center rounded-lg ${k === 2 ? "bg-ink text-cream" : "bg-cream"}`}>{12 + k}</div>
                <div className="mt-1 flex h-1.5 justify-center gap-0.5">
                  {k === 1 && <span className="size-1.5 rounded-full bg-rani" />}
                  {k === 3 && <span className="size-1.5 rounded-full bg-marigold" />}
                  {k === 3 && <span className="size-1.5 rounded-full bg-indigo" />}
                  {k === 5 && <span className="size-1.5 rounded-full bg-coral" />}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 flex items-center gap-2 rounded-lg bg-rani/10 px-2.5 py-1.5 text-xs font-semibold">
            <span className="size-2 rounded-full bg-rani" /> {u.shoot}
          </p>
        </m.div>
        <m.div
          initial={{ opacity: 0, y: -20, scale: 0.9 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ delay: 0.45, type: "spring", stiffness: 320, damping: 20 }}
          data-theme="light" className="relative -mt-2 ml-6 flex items-center gap-2.5 rounded-2xl bg-ink p-3 text-cream shadow-xl"
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-marigold text-base text-on-accent">⏰</span>
          <div>
            <p className="text-[10px] font-bold text-cream/60 uppercase">{u.tomorrow}</p>
            <p className="text-[13px] font-semibold">{u.reminder}</p>
          </div>
        </m.div>
      </div>
    );

  /* 3 · Contract: clause options as toggles, sent on WhatsApp */
  if (i === 2)
    return (
      <m.div {...pop} className={card}>
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold">{u.contract}</p>
          <span className="rounded bg-indigo/10 px-1.5 py-0.5 text-[10px] font-bold text-indigo">PDF</span>
        </div>
        <div className="mt-3 space-y-1.5">
          {u.clauses.map(([k, v], ci) => (
            <m.div key={k} {...after(0.15 + ci * 0.1)} className="flex items-center justify-between rounded-lg bg-cream px-2.5 py-2">
              <span className="text-xs font-semibold">{k}</span>
              <span className="flex items-center gap-1.5 text-[11px] text-ink-soft">
                {v}
                <span className="relative h-3.5 w-6 rounded-full bg-mint">
                  <span className="absolute top-0.5 right-0.5 size-2.5 rounded-full bg-white" />
                </span>
              </span>
            </m.div>
          ))}
        </div>
        <m.div {...after(0.6)} className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-[#25d366] py-2.5 text-sm font-semibold text-white">
          <WhatsAppIcon className="size-4" /> {u.send}
        </m.div>
      </m.div>
    );

  /* 4 · Invoice: the WhatsApp share with GST invoice + UPI */
  if (i === 3)
    return (
      <m.div {...pop} data-theme="light" className="w-full max-w-[310px] rounded-2xl bg-[#e7ddd3] p-3">
        <div className="ml-auto w-[90%] rounded-2xl rounded-tr-sm bg-[#d9fdd3] p-2.5 text-ink shadow-sm">
          <div className="flex items-center gap-2 rounded-xl bg-white/70 p-2">
            <span className="grid size-9 place-items-center rounded-lg bg-coral text-[10px] font-bold text-on-primary">PDF</span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold">KOL/2026-27/0012</p>
              <p className="text-[10px] text-ink-soft">₹39,500 · GST 18% · TDS 10%</p>
            </div>
          </div>
          <p className="mt-2 text-xs">{u.invoiceMsg}</p>
          <p className="mt-1 text-right text-[9px] text-ink-soft">10:42 ✓✓</p>
        </div>
        <m.div {...after(0.45)} className="mt-2 flex w-fit items-center gap-2.5 rounded-2xl bg-paper p-2 pr-3 text-ink shadow-sm">
          {/* tiny QR */}
          <div className="grid size-9 grid-cols-5 gap-px rounded bg-white p-1">
            {"1011101010011101010110101".split("").map((b, k) => (
              <span key={k} className={b === "1" ? "bg-ink" : ""} />
            ))}
          </div>
          <span className="text-xs font-bold">{u.pay} →</span>
        </m.div>
      </m.div>
    );

  /* 5 · Payment tracking: statuses + a nudge */
  if (i === 4)
    return (
      <div className="w-full max-w-[310px] space-y-2">
        {[
          { b: "Glow Theory", v: "₹45,000", s: u.paid, c: "bg-mint/15 text-paid" },
          { b: "Nila Home", v: "₹39,500", s: u.viewed, c: "bg-indigo/10 text-indigo" },
          { b: "Masala Co.", v: "₹18,500", s: u.late, c: "bg-coral/15 text-coral", nudge: true },
        ].map((r, k) => (
          <m.div
            key={r.b}
            initial={{ opacity: 0, x: 40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ delay: k * 0.12, type: "spring", stiffness: 260, damping: 24 }}
            className="flex items-center gap-3 rounded-2xl bg-paper p-3 text-ink shadow-[0_10px_30px_-15px_rgba(23,19,14,0.5)]"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-bold">{r.b}</p>
              <p className="text-[11px] text-ink-soft">{r.v}</p>
            </div>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${r.c}`}>{r.s}</span>
            {r.nudge && (
              <m.span
                animate={{ scale: [1, 1.08, 1] }}
                transition={{ repeat: Infinity, duration: 1.6, delay: 1 }}
                className="flex items-center gap-1 rounded-full bg-[#25d366] px-2 py-1 text-[10px] font-bold text-white"
              >
                <WhatsAppIcon className="size-3" /> {u.nudge}
              </m.span>
            )}
          </m.div>
        ))}
      </div>
    );

  /* 6 · Verified portfolio: the link you send brands */
  return (
    <m.div {...pop} className={card}>
      <div className="flex items-center gap-3">
        <div className="grid size-11 place-items-center rounded-full bg-gradient-to-br from-marigold to-rani font-display font-bold text-white">R</div>
        <div>
          <p className="text-sm font-bold">Riya Cooks</p>
          <p className="text-[11px] text-ink-soft">kolabo.in/@riyacooks</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {["from-rani to-coral", "from-indigo to-rani", "from-marigold to-coral"].map((g, k) => (
          <m.div key={k} {...after(0.15 + k * 0.1)} className={`relative aspect-[4/5] rounded-lg bg-gradient-to-br ${g}`}>
            <m.span
              initial={{ opacity: 0, scale: 1.8, rotate: -15 }}
              whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
              viewport={{ once: true, amount: 0.5 }}
              transition={{ delay: 0.5 + k * 0.2, type: "spring", stiffness: 500, damping: 16 }}
              className="absolute right-1 bottom-1 grid size-5 place-items-center rounded-full bg-paper text-[10px] font-bold text-mint"
            >
              ✓
            </m.span>
          </m.div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-ink py-2.5 text-sm font-semibold text-cream">↗ {u.share}</div>
    </m.div>
  );
}
