"use client";

import { AnimatePresence, m, useMotionValueEvent, useScroll } from "motion/react";
import { useRef, useState } from "react";
import { WhatsAppIcon } from "./hero";
import { useLang } from "./providers";
import { Reveal } from "./reveal";

export const Eyebrow = ({ children, className = "text-coral" }: { children: React.ReactNode; className?: string }) => (
  <p className={`text-sm font-bold tracking-widest uppercase ${className}`}>{children}</p>
);

export const H2 = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <h2 className={`mt-3 font-display text-[2.15rem] leading-[1.08] font-extrabold tracking-tight md:text-5xl ${className}`}>{children}</h2>
);

/* ───────── The pain, in their words ───────── */
export function Pain() {
  const { t } = useLang();
  const p = t.pain;
  return (
    <section className="px-5 py-20 md:py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-2">
        <Reveal>
          <Eyebrow>{p.eyebrow}</Eyebrow>
          <H2>{p.title}</H2>
          <p className="mt-6 hidden text-lg leading-relaxed text-ink-soft md:block">{p.punch}</p>
        </Reveal>

        <div data-theme="light" className="rounded-[1.75rem] bg-[#ece3d6] p-3 sm:p-4">
          {p.chats.map((c, i) => (
            <m.div
              key={i}
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.8 }}
              transition={{ type: "spring", stiffness: 260, damping: 24, delay: i * 0.08 }}
              className="mb-4 last:mb-0"
            >
              <div className="w-[88%] rounded-2xl rounded-tl-sm bg-paper px-3.5 py-2.5 shadow-sm">
                <p className="text-[15px] leading-snug">{c.msg}</p>
                <p className="mt-1 text-right text-[10px] text-ink-soft">{"meta" in c && c.meta ? `${c.meta} · ` : ""}10:4{i}</p>
              </div>
              <m.p
                initial={{ opacity: 0, x: -10 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 1 }}
                transition={{ delay: 0.25 + i * 0.08 }}
                className="mt-1.5 ml-1 inline-flex items-center gap-1.5 rounded-full bg-coral/12 px-2.5 py-1 text-xs font-bold text-coral"
              >
                ✕ {c.tag}
              </m.p>
            </m.div>
          ))}
        </div>

        <Reveal className="md:hidden">
          <p className="text-xl leading-snug font-semibold">{p.punch}</p>
        </Reveal>
      </div>
    </section>
  );
}

/* ───────── How it works: one deal flows through every stage as you scroll ───────── */
export function DealFlow() {
  const { t } = useLang();
  const f = t.flow;
  const n = t.stages.length;
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [stage, setStage] = useState(0);

  // Scroll drives the stage, so it only re-renders 8 times across the whole section.
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const s = Math.min(n - 1, Math.max(0, Math.floor(p * n * 1.08)));
    setStage((prev) => (prev === s ? prev : s));
  });

  const step = stage <= 1 ? 0 : stage <= 5 ? 1 : 2;
  const paid = stage === n - 1;

  return (
    <section id="flow" ref={ref} className="relative h-[340svh] md:h-[300vh]">
      <div className="sticky top-0 flex h-svh flex-col justify-center px-5 pt-20 pb-5 md:pt-24">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-5 md:grid-cols-2 md:gap-14">
          {/* Copy: the 3 steps, one in focus at a time */}
          <div className="md:order-1">
            <div className="[@media(max-height:720px)]:hidden">
              <Eyebrow>{f.eyebrow}</Eyebrow>
              <h2 className="mt-2 font-display text-2xl leading-tight font-extrabold tracking-tight md:text-5xl">{f.title}</h2>
            </div>

            {/* Mobile: the focused step only */}
            <div className="relative mt-4 min-h-[112px] md:hidden">
              <div className="mb-2 flex gap-1.5">
                {f.steps.map((_, i) => (
                  <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-ink/10">
                    <m.span className="block h-full origin-left bg-coral" animate={{ scaleX: i <= step ? 1 : 0 }} />
                  </span>
                ))}
              </div>
              <AnimatePresence mode="wait" initial={false}>
                <m.div key={step} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.25 }}>
                  <p className="font-display text-xl font-bold">
                    <span className="text-coral">0{step + 1} </span>
                    {f.steps[step].title}
                  </p>
                  <p className="mt-1 text-[15px] leading-snug text-ink-soft">{f.steps[step].body}</p>
                </m.div>
              </AnimatePresence>
            </div>

            {/* Desktop: all steps, focused one lit */}
            <ol className="mt-10 hidden space-y-6 md:block">
              {f.steps.map((s, i) => (
                <li key={i} className={`border-l-4 pl-5 transition-all duration-500 ${i === step ? "border-coral opacity-100" : "border-line opacity-40"}`}>
                  <p className="font-display text-2xl font-bold">
                    <span className="text-coral">0{i + 1} </span>
                    {s.title}
                  </p>
                  <p className="mt-1 text-lg text-ink-soft">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>

          {/* The deal card */}
          <div className="relative mx-auto w-full max-w-[360px] md:order-2">
            <div className="relative overflow-hidden rounded-[1.75rem] border border-line bg-paper p-4 shadow-[0_30px_60px_-30px_rgba(23,19,14,0.4)]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="grid size-10 place-items-center rounded-xl bg-rani font-bold text-on-status">G</div>
                  <div>
                    <p className="font-bold">Glow Theory</p>
                    <p className="text-xs text-ink-soft">{t.phone.deliverables}</p>
                  </div>
                </div>
                <p className="font-display text-lg font-extrabold">₹45,000</p>
              </div>

              <ol className="relative mt-4">
                {/* progress rail */}
                <span className="absolute top-3 bottom-3 left-[11px] w-0.5 bg-line" />
                <m.span
                  className="absolute top-3 bottom-3 left-[11px] w-0.5 origin-top bg-mint"
                  animate={{ scaleY: stage / (n - 1) }}
                  transition={{ type: "spring", stiffness: 160, damping: 26 }}
                />
                {t.stages.map((s, i) => {
                  const done = i < stage || (paid && i === stage);
                  const current = i === stage;
                  return (
                    <li key={i} className="relative flex min-h-[34px] items-center gap-3 [@media(max-height:720px)]:min-h-[29px]">
                      {current && (
                        <m.span
                          layoutId="flow-row"
                          transition={{ type: "spring", stiffness: 380, damping: 34 }}
                          className={`absolute inset-y-0.5 -right-1 -left-1 rounded-xl ${paid ? "bg-mint/15" : "bg-coral/10"}`}
                        />
                      )}
                      <span
                        className={`relative z-10 grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold transition-colors duration-300 ${
                          done ? "bg-mint text-on-primary" : current ? "bg-coral text-on-primary" : "border-2 border-line bg-paper"
                        }`}
                      >
                        {done ? "✓" : current ? "•" : ""}
                      </span>
                      <span className={`relative text-[13px] font-semibold transition-colors ${i > stage ? "text-ink-soft/50" : ""}`}>{s}</span>
                      <AnimatePresence>
                        {i <= stage && (
                          <m.span
                            initial={{ opacity: 0, x: 8 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0 }}
                            className="relative ml-auto truncate pl-2 text-right text-[11px] text-ink-soft"
                          >
                            {f.details[i]}
                          </m.span>
                        )}
                      </AnimatePresence>
                    </li>
                  );
                })}
              </ol>

              <div className="relative mt-3 h-14">
                <AnimatePresence>
                  {stage === n - 2 && (
                    <m.div
                      key="wa"
                      initial={{ y: 60, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: 60, opacity: 0 }}
                      data-theme="light"
                      className="absolute inset-0 flex items-center gap-2.5 rounded-2xl bg-[#d9fdd3] p-3 shadow-lg"
                    >
                      <WhatsAppIcon className="size-6 text-[#25d366]" />
                      <p className="text-[13px] font-semibold">{t.chips.invoice} ✓✓</p>
                    </m.div>
                  )}
                  {paid && (
                    <m.div
                      key="paid"
                      initial={{ y: 60, opacity: 0, scale: 0.9 }}
                      animate={{ y: 0, opacity: 1, scale: 1 }}
                      exit={{ y: 60, opacity: 0 }}
                      transition={{ type: "spring", stiffness: 300, damping: 18 }}
                      className="absolute inset-0 flex items-center justify-between rounded-2xl bg-mint p-3.5 text-on-status shadow-lg"
                    >
                      <span className="font-display text-lg font-extrabold">🎉 {f.toast}</span>
                      <span className="font-display text-lg font-extrabold">₹45,000</span>
                    </m.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <AnimatePresence>
              {stage === 0 && (
                <m.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-3 text-center text-xs font-semibold text-ink-soft">
                  <m.span className="inline-block" animate={{ y: [0, 4, 0] }} transition={{ repeat: Infinity, duration: 1.4 }}>
                    ↓
                  </m.span>{" "}
                  {f.scroll}
                </m.p>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────── Portfolio: the long-term moat ───────── */
export function Portfolio() {
  const { t } = useLang();
  const p = t.portfolio;
  return (
    <section className="px-3 py-6">
      <div data-theme="light" className="mx-auto grid max-w-6xl items-center gap-10 overflow-hidden rounded-[2.25rem] bg-ink px-5 py-14 text-cream md:grid-cols-2 md:px-14 md:py-20">
        <Reveal>
          <Eyebrow className="text-marigold">{p.eyebrow}</Eyebrow>
          <H2>{p.title}</H2>
          <p className="mt-4 text-lg leading-relaxed text-cream/70">{p.body}</p>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="mx-auto max-w-sm rounded-[1.75rem] bg-cream p-4 text-ink">
            <div className="flex items-center gap-3">
              <div className="grid size-12 place-items-center rounded-full bg-gradient-to-br from-marigold to-rani font-display text-lg font-bold text-white">R</div>
              <div>
                <p className="font-bold">Riya Cooks</p>
                <p className="text-xs text-ink-soft">kolabo.in/@riyacooks</p>
              </div>
            </div>
            <div className="mt-4 space-y-2">
              {p.entries.map((e, i) => (
                <div key={e} className="flex items-center justify-between rounded-xl bg-paper px-3 py-2.5">
                  <span className="text-[13px] font-semibold">{e}</span>
                  <m.span
                    initial={{ opacity: 0, scale: 1.8, rotate: -12 }}
                    whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
                    viewport={{ once: true, amount: 1 }}
                    transition={{ type: "spring", stiffness: 500, damping: 18, delay: 0.3 + i * 0.25 }}
                    className="shrink-0 rounded-full bg-mint/15 px-2 py-0.5 text-[11px] font-bold whitespace-nowrap text-mint"
                  >
                    ✓ {p.verified}
                  </m.span>
                </div>
              ))}
            </div>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-ink-soft">🔒 {p.private}</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ───────── Creator pricing: no monthly plan anywhere ───────── */
export function CreatorPricing() {
  const { t } = useLang();
  const p = t.creatorPricing;
  return (
    <section id="pricing" className="scroll-mt-20 px-5 py-20 md:py-28">
      <Reveal className="mx-auto max-w-3xl text-center">
        <Eyebrow>{p.eyebrow}</Eyebrow>
        <H2>{p.title}</H2>
      </Reveal>

      <div className="relative mx-auto mt-12 grid max-w-4xl gap-4 md:grid-cols-2">
        <Reveal>
          <div className="h-full rounded-[1.75rem] border border-line bg-paper p-6">
            <p className="font-display text-xl font-bold">{p.free.name}</p>
            <p className="mt-3">
              <span className="font-display text-5xl font-extrabold">{p.free.price}</span> <span className="text-ink-soft">{p.free.note}</span>
            </p>
            <ul className="mt-6 space-y-3 text-[15px]">
              {p.free.feats.map((f) => (
                <li key={f} className="flex gap-2.5">
                  <span className="text-mint">✓</span>
                  {f}
                </li>
              ))}
            </ul>
          </div>
        </Reveal>

        <Reveal delay={0.08}>
          <div data-theme="light" className="relative h-full rounded-[1.75rem] bg-ink p-6 text-cream">
            {/* rotating stamp */}
            <div className="absolute -top-8 -right-2 size-24 md:-right-8">
              <svg viewBox="0 0 100 100" className="size-full animate-[spin_18s_linear_infinite] motion-reduce:animate-none">
                <defs>
                  <path id="stamp-circle" d="M50 50 m-38 0 a38 38 0 1 1 76 0 a38 38 0 1 1 -76 0" />
                </defs>
                <circle cx="50" cy="50" r="49" fill="var(--color-marigold)" />
                <text fontSize="10" fontWeight="700" fill="var(--color-ink)" textLength="234" lengthAdjust="spacingAndGlyphs">
                  <textPath href="#stamp-circle">{p.stamp.toUpperCase()} ✦ </textPath>
                </text>
              </svg>
              <span className="absolute inset-0 grid place-items-center text-2xl">∞</span>
            </div>
            <p className="font-display text-xl font-bold">{p.paid.name}</p>
            <p className="mt-3">
              {p.paid.from && <span className="text-cream/70">{p.paid.from} </span>}
              <span className="font-display text-5xl font-extrabold text-marigold">{p.paid.price}</span>{" "}
              <span className="text-cream/70">{p.paid.note}</span>
            </p>
            <ul className="mt-6 space-y-3 text-[15px]">
              {p.paid.feats.map((f) => (
                <li key={f} className="flex gap-2.5">
                  <span className="text-marigold">✓</span>
                  {f}
                </li>
              ))}
            </ul>
            <p className="mt-6 rounded-xl bg-white/8 px-3 py-2.5 text-sm text-cream/80">{p.paid.launch}</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
